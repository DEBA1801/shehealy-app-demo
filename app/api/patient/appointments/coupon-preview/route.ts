import { NextRequest, NextResponse } from 'next/server';

import {
  PatientAuthError,
  requireAuthenticatedUserFromRequest,
  requirePatientFeatureAccess,
} from '@/src/features/patient/lib/patientAuth';
import {
  previewAppointmentCoupon,
  type CouponPreviewResult,
} from '@/src/shared/lib/discountCoupons';
import { withRouteMonitoring } from '@/src/shared/lib/technicalMonitoring';

type CouponPreviewRequestBody = {
  doctor_user_id?: string;
  slot_id?: string;
  coupon_code?: string;
};

type CouponPreviewRouteResponse = CouponPreviewResult | { error: string };

export const POST = withRouteMonitoring(
  {
    routeKey: 'payment_verify',
    slowThresholdMs: 3000,
  },
  async (
    request: NextRequest
  ): Promise<NextResponse<CouponPreviewRouteResponse>> => {
    let body: CouponPreviewRequestBody;

    try {
      body = (await request.json()) as CouponPreviewRequestBody;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
    }

    try {
      const user = await requireAuthenticatedUserFromRequest(request);
      await requirePatientFeatureAccess({
        userId: user.id,
        feature: 'bookings',
      });
      const preview = await previewAppointmentCoupon({
        patientUserId: user.id,
        doctorUserId: body.doctor_user_id?.trim() ?? '',
        slotId: body.slot_id?.trim() ?? '',
        couponCode: body.coupon_code?.trim() ?? '',
      });

      return NextResponse.json(preview, { status: preview.valid ? 200 : 400 });
    } catch (error) {
      console.error('Unexpected error while previewing appointment coupon:', error);

      if (error instanceof PatientAuthError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode });
      }

      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Internal server error.' },
        { status: 500 }
      );
    }
  }
);
