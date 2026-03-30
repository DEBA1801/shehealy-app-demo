import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  listAssignedPatients,
  updateDoctorPatientCareStatus,
  type DoctorAssignedPatient,
  type DoctorCareStatus,
} from '@/src/features/doctor/lib/doctorPortal';

type DoctorPatientsResponse =
  | { patients: DoctorAssignedPatient[] }
  | { error: string };

export async function GET(
  request: NextRequest
): Promise<NextResponse<DoctorPatientsResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const patients = await listAssignedPatients(user.id);

    return NextResponse.json({ patients }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while loading assigned patients:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest
): Promise<NextResponse<{ success: true } | { error: string }>> {
  let body: {
    patient_user_id?: unknown;
    latest_appointment_id?: unknown;
    care_status?: unknown;
    notes?: unknown;
    next_review_due_at?: unknown;
    mark_reviewed?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.patient_user_id !== 'string' || body.patient_user_id.trim().length === 0) {
    return NextResponse.json({ error: 'A valid patient user id is required.' }, { status: 400 });
  }

  const validCareStatuses: DoctorCareStatus[] = [
    'new_patient',
    'ongoing_care',
    'high_attention',
    'awaiting_response',
    'completed_care',
  ];

  if (
    body.care_status !== undefined &&
    body.care_status !== null &&
    (typeof body.care_status !== 'string' ||
      !validCareStatuses.includes(body.care_status as DoctorCareStatus))
  ) {
    return NextResponse.json({ error: 'A valid care status is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);

    await updateDoctorPatientCareStatus({
      doctorUserId: user.id,
      patientUserId: body.patient_user_id.trim(),
      latestAppointmentId:
        typeof body.latest_appointment_id === 'string' ? body.latest_appointment_id : null,
      careStatus:
        typeof body.care_status === 'string'
          ? (body.care_status as DoctorCareStatus)
          : null,
      notes: typeof body.notes === 'string' ? body.notes : null,
      nextReviewDueAt:
        typeof body.next_review_due_at === 'string' ? body.next_review_due_at : null,
      markReviewed: body.mark_reviewed === false ? false : true,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while updating patient care status:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
