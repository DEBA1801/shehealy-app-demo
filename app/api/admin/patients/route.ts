import { NextRequest, NextResponse } from 'next/server';

import {
  AdminAuthError,
  requireAdminUserFromRequest,
} from '@/src/features/admin/lib/adminAuth';
import {
  normalizeAdminPatientView,
  type AdminPatientsResponse,
  type AdminPatientMutationAction,
  type AdminPatientView,
} from '@/src/features/admin/lib/adminPatients';
import { listAdminPatientList, mutateAdminPatient } from '@/src/features/admin/lib/adminPatientsData';
import type { PatientOutreachStatus } from '@/src/features/patient/lib/patientAdminControls';

type AdminPatientMutationBody = {
  patient_user_id?: unknown;
  action?: unknown;
  reason?: unknown;
  outreach_status?: unknown;
  appointment_id?: unknown;
  notification_id?: unknown;
};

type AdminPatientMutationResponse = { success: true } | { error: string };

function parsePageParam(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? String(fallback), 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<AdminPatientsResponse>> {
  try {
    await requireAdminUserFromRequest(request);
    const statusParam = normalizeAdminPatientView(
      request.nextUrl.searchParams.get('status')
    );
    const status = statusParam satisfies AdminPatientView;
    const search = request.nextUrl.searchParams.get('search') ?? '';
    const page = parsePageParam(request.nextUrl.searchParams.get('page'), 1);
    const limit = parsePageParam(request.nextUrl.searchParams.get('limit'), 20);
    const roster = await listAdminPatientList({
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
): Promise<NextResponse<AdminPatientMutationResponse>> {
  let body: AdminPatientMutationBody;

  try {
    body = (await request.json()) as AdminPatientMutationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.patient_user_id !== 'string' || !body.patient_user_id.trim()) {
    return NextResponse.json(
      { error: 'patient_user_id is required.' },
      { status: 400 }
    );
  }

  const validActions: AdminPatientMutationAction[] = [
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
    !validActions.includes(body.action as AdminPatientMutationAction)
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
    await mutateAdminPatient({
      adminUserId: adminUser.id,
      patientUserId: body.patient_user_id.trim(),
      action: body.action as AdminPatientMutationAction,
      reason: typeof body.reason === 'string' ? body.reason : null,
      outreachStatus: body.outreach_status as PatientOutreachStatus | undefined,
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
