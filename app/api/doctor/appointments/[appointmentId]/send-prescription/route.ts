import { NextRequest, NextResponse } from 'next/server';

import {
  DoctorAuthError,
  requireAuthenticatedDoctorFromRequest,
} from '@/src/features/doctor/lib/doctorAuth';
import {
  DOCTOR_UNATTENDED_PRESCRIPTION_ERROR,
  type DoctorPrescriptionMedicationInput,
  sendDoctorPrescriptionToPatient,
} from '@/src/features/doctor/lib/doctorPortal';

type SendPrescriptionResponse =
  | Awaited<ReturnType<typeof sendDoctorPrescriptionToPatient>>
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type SendPrescriptionBody = {
  note_text?: unknown;
  presenting_concern?: unknown;
  clinical_observations?: unknown;
  care_plan?: unknown;
  follow_up_at?: unknown;
  medications?: unknown;
};

function toMedicationRows(value: unknown): DoctorPrescriptionMedicationInput[] | null {
  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    return null;
  }

  const rows: DoctorPrescriptionMedicationInput[] = [];

  for (const entry of value) {
    if (!entry || typeof entry !== 'object') {
      return null;
    }

    const candidate = entry as Record<string, unknown>;

    if (
      typeof candidate.medicine !== 'string' ||
      typeof candidate.dosage !== 'string' ||
      typeof candidate.frequency !== 'string' ||
      typeof candidate.duration !== 'string'
    ) {
      return null;
    }

    rows.push({
      medicine: candidate.medicine,
      dosage: candidate.dosage,
      frequency: candidate.frequency,
      duration: candidate.duration,
    });
  }

  return rows;
}

export async function POST(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<SendPrescriptionResponse>> {
  let body: SendPrescriptionBody;

  try {
    body = (await request.json()) as SendPrescriptionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const medications = toMedicationRows(body.medications);

  if (medications === null) {
    return NextResponse.json(
      { error: 'Medication rows must be a list of text values.' },
      { status: 400 }
    );
  }

  if (
    body.follow_up_at !== undefined &&
    body.follow_up_at !== null &&
    typeof body.follow_up_at !== 'string'
  ) {
    return NextResponse.json(
      { error: 'The follow-up date must be a valid ISO string.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { appointmentId } = await context.params;
    const result = await sendDoctorPrescriptionToPatient({
      doctorUserId: user.id,
      appointmentId,
      noteText: typeof body.note_text === 'string' ? body.note_text : null,
      presentingConcern:
        typeof body.presenting_concern === 'string' ? body.presenting_concern : null,
      clinicalObservations:
        typeof body.clinical_observations === 'string'
          ? body.clinical_observations
          : null,
      carePlan: typeof body.care_plan === 'string' ? body.care_plan : null,
      followUpAt: typeof body.follow_up_at === 'string' ? body.follow_up_at : null,
      medications,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (
      error instanceof Error &&
      error.message === DOCTOR_UNATTENDED_PRESCRIPTION_ERROR
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error('Unexpected error while sending prescription email:', error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
