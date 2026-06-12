import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  normalizeAdminHealieView,
  type AdminHealiesResponse,
  type AdminHealieMutationAction,
  type AdminHealieView,
} from '@/src/features/admin/lib/adminHealies';
import { listAdminHealieList, mutateAdminHealie } from '@/src/features/admin/lib/adminHealiesData';
import type { HealieOutreachStatus } from '@/src/features/healie/lib/healieAdminControls';

type AdminHealieMutationBody = {
  healie_user_id?: unknown;
  action?: unknown;
  reason?: unknown;
  outreach_status?: unknown;
  appointment_id?: unknown;
  notification_id?: unknown;
};

type AdminHealieMutationResponse = { success: true } | { error: string };

function parsePageParam(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? String(fallback), 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminHealiesResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const statusParam = normalizeAdminHealieView(
      request.nextUrl.searchParams.get('status')
    );
    const status = statusParam satisfies AdminHealieView;
    const search = request.nextUrl.searchParams.get('search') ?? '';
    const page = parsePageParam(request.nextUrl.searchParams.get('page'), 1);
    const limit = parsePageParam(request.nextUrl.searchParams.get('limit'), 20);
    const roster = await listAdminHealieList({
      status,
      search,
      page,
      limit,
    });

    return NextResponse.json(roster, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading admin patient operations:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<AdminHealieMutationResponse>> {
  let body: AdminHealieMutationBody;

  try {
    body = (await request.json()) as AdminHealieMutationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.healie_user_id !== 'string' || !body.healie_user_id.trim()) {
    return NextResponse.json(
      { error: 'healie_user_id is required.' },
      { status: 400 }
    );
  }

  const validActions: AdminHealieMutationAction[] = [
    'suspend_access',
    'restore_access',
    'pause_bookings',
    'resume_bookings',
    'pause_chat',
    'resume_chat',
    'require_manual_review',
    'clear_manual_review',
    'flag_risk',
    'resolve_risk',
    'flag_duplicate',
    'clear_duplicate',
    'update_outreach_status',
    'cancel_appointment',
    'retry_notification',
  ];

  if (
    typeof body.action !== 'string' ||
    !validActions.includes(body.action as AdminHealieMutationAction)
  ) {
    return NextResponse.json({ error: 'A valid action is required.' }, { status: 400 });
  }

  if (
    body.reason !== undefined &&
    body.reason !== null &&
    typeof body.reason !== 'string'
  ) {
    return NextResponse.json({ error: 'reason must be a string.' }, { status: 400 });
  }

  if (
    body.outreach_status !== undefined &&
    body.outreach_status !== null &&
    (typeof body.outreach_status !== 'string' ||
      !['new', 'under_review', 'contact_attempted', 'resolved'].includes(
        body.outreach_status
      ))
  ) {
    return NextResponse.json(
      { error: 'A valid outreach_status is required.' },
      { status: 400 }
    );
  }

  if (
    body.appointment_id !== undefined &&
    body.appointment_id !== null &&
    typeof body.appointment_id !== 'string'
  ) {
    return NextResponse.json(
      { error: 'appointment_id must be a string.' },
      { status: 400 }
    );
  }

  if (
    body.notification_id !== undefined &&
    body.notification_id !== null &&
    typeof body.notification_id !== 'string'
  ) {
    return NextResponse.json(
      { error: 'notification_id must be a string.' },
      { status: 400 }
    );
  }

  try {
    const adminUser = await requireAdminUserFromRequest(request);
    await mutateAdminHealie({
      adminUserId: adminUser.id,
      healieUserId: body.healie_user_id.trim(),
      action: body.action as AdminHealieMutationAction,
      reason: typeof body.reason === 'string' ? body.reason : null,
      outreachStatus: body.outreach_status as HealieOutreachStatus | undefined,
      appointmentId:
        typeof body.appointment_id === 'string' ? body.appointment_id : null,
      notificationId:
        typeof body.notification_id === 'string' ? body.notification_id : null,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating admin patient controls:', error);

    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
