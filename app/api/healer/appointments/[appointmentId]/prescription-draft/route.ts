import { NextRequest, NextResponse } from 'next/server';

import {
  HealerAuthError,
  requireAuthenticatedHealerFromRequest,
} from '@/src/features/healer/lib/healerAuth';
import {
  HEALER_UNATTENDED_PRESCRIPTION_ERROR,
  type HealerCareStatus,
  saveHealerPrescriptionDraft,
} from '@/src/features/healer/lib/healerPortal';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    appointmentId: string;
  }>;
};

type PrescriptionDraftBody = {
  note_text?: unknown;
  prescription_text?: unknown;
  follow_up_plan?: unknown;
  presenting_concern?: unknown;
  clinical_observations?: unknown;
  care_plan?: unknown;
  follow_up_at?: unknown;
  care_status?: unknown;
  care_status_note?: unknown;
  next_review_due_at?: unknown;
};

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  let body: PrescriptionDraftBody;

  try {
    body = (await request.json()) as PrescriptionDraftBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const validCareStatuses: HealerCareStatus[] = [
    'new_healie',
    'ongoing_care',
    'high_attention',
    'awaiting_response',
    'completed_care',
  ];

  if (
    body.care_status !== undefined &&
    body.care_status !== null &&
    (typeof body.care_status !== 'string' ||
      !validCareStatuses.includes(body.care_status as HealerCareStatus))
  ) {
    return NextResponse.json({ error: 'A valid care status is required.' }, { status: 400 });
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
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { appointmentId } = await context.params;
    const draftPayload = {
      prescription_status: 'draft',
      healerUserId: user.id,
      appointmentId,
      noteText: textOrNull(body.note_text),
      prescriptionText: textOrNull(body.prescription_text),
      followUpPlan: textOrNull(body.follow_up_plan),
      presentingConcern: textOrNull(body.presenting_concern),
      clinicalObservations: textOrNull(body.clinical_observations),
      carePlan: textOrNull(body.care_plan),
      followUpAt: textOrNull(body.follow_up_at),
      careStatus:
        typeof body.care_status === 'string'
          ? (body.care_status as HealerCareStatus)
          : null,
      careStatusNote: textOrNull(body.care_status_note),
      nextReviewDueAt: textOrNull(body.next_review_due_at),
    };

    const detail = await saveHealerPrescriptionDraft(draftPayload);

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

    if (
      error instanceof Error &&
      error.message === HEALER_UNATTENDED_PRESCRIPTION_ERROR
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error('Unexpected error while saving healer prescription draft:', error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
