import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  HEALER_UNATTENDED_PRESCRIPTION_ERROR,
  HealerAppointmentTransitionError,
  type HealerAppointmentOutcome,
  type HealerCareStatus,
  type HealerFollowUpTaskStatus,
  type HealerFollowUpTaskType,
  getHealerConsultationDetail,
  saveHealerConsultationDetail,
} from '@/src/features/healer/lib/healerPortal';

export const dynamic = 'force-dynamic';

type HealerAppointmentResponse =
  | Awaited<ReturnType<typeof getHealerConsultationDetail>>
  | { error: string };

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerAppointmentResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await getHealerConsultationDetail({
      healerUserId: user.id,
      appointmentId,
    });

    return NextResponse.json(detail, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Unexpected error while loading healer consultation detail:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<HealerAppointmentResponse>> {
  let body: {
    status?: unknown;
    note_text?: unknown;
    prescription_text?: unknown;
    follow_up_plan?: unknown;
    presenting_concern?: unknown;
    clinical_observations?: unknown;
    care_plan?: unknown;
    follow_up_at?: unknown;
    appointment_outcome?: unknown;
    care_status?: unknown;
    care_status_note?: unknown;
    next_review_due_at?: unknown;
    follow_up_task_title?: unknown;
    follow_up_task_notes?: unknown;
    follow_up_task_type?: unknown;
    follow_up_task_status?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    typeof body.status !== 'string' ||
    ![
      'payment_pending',
      'requested',
      'confirmed',
      'completed',
      'cancelled',
      'no_show',
      'payment_failed',
      'payment_expired',
    ].includes(body.status)
  ) {
    return NextResponse.json({ error: 'A valid appointment status is required.' }, { status: 400 });
  }

  const validAppointmentOutcomes: HealerAppointmentOutcome[] = [
    'routine_follow_up',
    'requires_follow_up',
    'referred_out',
    'self_help_plan_given',
    'urgent_review_needed',
  ];
  const validCareStatuses: HealerCareStatus[] = [
    'new_patient',
    'ongoing_care',
    'high_attention',
    'awaiting_response',
    'completed_care',
  ];
  const validFollowUpTaskTypes: HealerFollowUpTaskType[] = [
    'check_in',
    'medication_review',
    'reassess_sleep',
    'follow_up_visit',
    'care_plan_review',
    'custom',
  ];
  const validFollowUpTaskStatuses: HealerFollowUpTaskStatus[] = [
    'open',
    'completed',
    'cancelled',
  ];

  if (
    body.appointment_outcome !== undefined &&
    body.appointment_outcome !== null &&
    (typeof body.appointment_outcome !== 'string' ||
      !validAppointmentOutcomes.includes(body.appointment_outcome as HealerAppointmentOutcome))
  ) {
    return NextResponse.json(
      { error: 'A valid appointment outcome is required.' },
      { status: 400 }
    );
  }

  if (
    body.care_status !== undefined &&
    body.care_status !== null &&
    (typeof body.care_status !== 'string' ||
      !validCareStatuses.includes(body.care_status as HealerCareStatus))
  ) {
    return NextResponse.json({ error: 'A valid care status is required.' }, { status: 400 });
  }

  if (
    body.follow_up_task_type !== undefined &&
    body.follow_up_task_type !== null &&
    (typeof body.follow_up_task_type !== 'string' ||
      !validFollowUpTaskTypes.includes(body.follow_up_task_type as HealerFollowUpTaskType))
  ) {
    return NextResponse.json(
      { error: 'A valid follow-up task type is required.' },
      { status: 400 }
    );
  }

  if (
    body.follow_up_task_status !== undefined &&
    body.follow_up_task_status !== null &&
    (typeof body.follow_up_task_status !== 'string' ||
      !validFollowUpTaskStatuses.includes(
        body.follow_up_task_status as HealerFollowUpTaskStatus
      ))
  ) {
    return NextResponse.json(
      { error: 'A valid follow-up task status is required.' },
      { status: 400 }
    );
  }

  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { appointmentId } = await context.params;
    const detail = await saveHealerConsultationDetail({
      healerUserId: user.id,
      appointmentId,
      status: body.status as
        | 'payment_pending'
        | 'requested'
        | 'confirmed'
        | 'completed'
        | 'cancelled'
        | 'no_show'
        | 'payment_failed'
        | 'payment_expired',
      noteText:
        body.note_text === undefined
          ? undefined
          : typeof body.note_text === 'string'
            ? body.note_text
            : null,
      prescriptionText:
        body.prescription_text === undefined
          ? undefined
          : typeof body.prescription_text === 'string'
            ? body.prescription_text
            : null,
      followUpPlan:
        body.follow_up_plan === undefined
          ? undefined
          : typeof body.follow_up_plan === 'string'
            ? body.follow_up_plan
            : null,
      presentingConcern:
        body.presenting_concern === undefined
          ? undefined
          : typeof body.presenting_concern === 'string'
            ? body.presenting_concern
            : null,
      clinicalObservations:
        body.clinical_observations === undefined
          ? undefined
          : typeof body.clinical_observations === 'string'
            ? body.clinical_observations
            : null,
      carePlan:
        body.care_plan === undefined
          ? undefined
          : typeof body.care_plan === 'string'
            ? body.care_plan
            : null,
      followUpAt:
        body.follow_up_at === undefined
          ? undefined
          : typeof body.follow_up_at === 'string'
            ? body.follow_up_at
            : null,
      appointmentOutcome:
        body.appointment_outcome === undefined
          ? undefined
          : typeof body.appointment_outcome === 'string'
            ? (body.appointment_outcome as HealerAppointmentOutcome)
            : null,
      careStatus:
        body.care_status === undefined
          ? undefined
          : typeof body.care_status === 'string'
            ? (body.care_status as HealerCareStatus)
            : null,
      careStatusNote:
        body.care_status_note === undefined
          ? undefined
          : typeof body.care_status_note === 'string'
            ? body.care_status_note
            : null,
      nextReviewDueAt:
        body.next_review_due_at === undefined
          ? undefined
          : typeof body.next_review_due_at === 'string'
            ? body.next_review_due_at
            : null,
      followUpTaskTitle:
        body.follow_up_task_title === undefined
          ? undefined
          : typeof body.follow_up_task_title === 'string'
            ? body.follow_up_task_title
            : null,
      followUpTaskNotes:
        body.follow_up_task_notes === undefined
          ? undefined
          : typeof body.follow_up_task_notes === 'string'
            ? body.follow_up_task_notes
            : null,
      followUpTaskType:
        body.follow_up_task_type === undefined
          ? undefined
          : typeof body.follow_up_task_type === 'string'
            ? (body.follow_up_task_type as HealerFollowUpTaskType)
            : null,
      followUpTaskStatus:
        body.follow_up_task_status === undefined
          ? undefined
          : typeof body.follow_up_task_status === 'string'
            ? (body.follow_up_task_status as HealerFollowUpTaskStatus)
            : null,
    });

    return NextResponse.json(detail, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (error instanceof HealerAppointmentTransitionError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (
      error instanceof Error &&
      error.message === HEALER_UNATTENDED_PRESCRIPTION_ERROR
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error('Unexpected error while saving healer consultation detail:', error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
