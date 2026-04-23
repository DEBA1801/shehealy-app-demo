import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  getAdminCouponById,
  updateAdminCoupon,
} from '@/src/features/admin/lib/adminCouponsData';

type RouteContext = {
  params: Promise<{
    couponId: string;
  }>;
};

type AdminCouponDetailResponse =
  | Awaited<ReturnType<typeof getAdminCouponById>>
  | Awaited<ReturnType<typeof updateAdminCoupon>>
  | { error: string };

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminCouponDetailResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const { couponId } = await context.params;
    return NextResponse.json(await getAdminCouponById({ couponId }), { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin coupon detail:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      {
        status: error instanceof Error && error.message === 'coupon_id was not found.' ? 404 : 500,
      }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<AdminCouponDetailResponse>> {
  let body: {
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
    await requireAdminUserFromRequest(request);
    const { couponId } = await context.params;
    const coupon = await updateAdminCoupon({
      couponId,
      discountType: body.discount_type ?? 'percentage',
      discountValue: body.discount_value ?? 0,
      currency: body.currency ?? null,
      expiresAt: body.expires_at ?? null,
      maxRedemptions: body.max_redemptions ?? null,
      notes: body.notes ?? null,
    });

    return NextResponse.json(coupon, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin coupon:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      {
        status:
          error instanceof Error &&
          [
            'coupon_id is required.',
            'A valid discount type is required.',
            'Discount value must be greater than zero.',
            'Percentage discounts cannot exceed 100.',
            'Flat discount coupons require a currency.',
            'expires_at must be a valid ISO date.',
            'max_redemptions must be greater than zero when provided.',
          ].includes(error.message)
            ? 400
            : 500,
      }
    );
  }
}
