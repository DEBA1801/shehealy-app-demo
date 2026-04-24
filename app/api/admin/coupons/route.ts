import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  createAdminCoupon,
  listAdminCoupons,
  retireAdminCoupon,
  restoreAdminCoupon,
} from '@/src/features/admin/lib/adminCouponsData';

type AdminCouponsResponse =
  | Awaited<ReturnType<typeof listAdminCoupons>>
  | Awaited<ReturnType<typeof createAdminCoupon>>
  | { success: true }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminCouponsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    return NextResponse.json(await listAdminCoupons(), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin coupons:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<AdminCouponsResponse>> {
  let body: {
    code?: string;
    discount_type?: 'percentage' | 'flat';
    discount_value?: number;
    currency?: string | null;
    expires_at?: string | null;
    max_redemptions?: number | null;
    notes?: string | null;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  try {
    const admin = await requireAdminUserFromRequest(request);
    const coupon = await createAdminCoupon({
      adminUserId: admin.id,
      code: body.code ?? '',
      discountType: body.discount_type ?? 'percentage',
      discountValue: body.discount_value ?? 0,
      currency: body.currency ?? null,
      expiresAt: body.expires_at ?? null,
      maxRedemptions: body.max_redemptions ?? null,
      notes: body.notes ?? null,
    });

    return NextResponse.json(coupon, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating admin coupon:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      {
        status:
          error instanceof Error &&
          [
            'Coupon code is required.',
            'A valid discount type is required.',
            'Discount value must be greater than zero.',
            'Percentage discounts cannot exceed 100.',
            'Flat discount coupons require a currency.',
            'expires_at must be a valid ISO date.',
            'max_redemptions must be greater than zero when provided.',
            'A coupon with this code already exists.',
          ].includes(error.message)
            ? 400
            : 500,
      }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<AdminCouponsResponse>> {
  let body: {
    coupon_id?: string;
    action?: 'retire' | 'restore';
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!['retire', 'restore'].includes(body.action ?? '')) {
    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  }

  try {
    const admin = await requireAdminUserFromRequest(request);

    if (body.action === 'retire') {
      await retireAdminCoupon({
        adminUserId: admin.id,
        couponId: body.coupon_id ?? '',
      });
    } else {
      await restoreAdminCoupon({
        couponId: body.coupon_id ?? '',
      });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin coupon status:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      {
        status: error instanceof Error && error.message === 'coupon_id is required.' ? 400 : 500,
      }
    );
  }
}
