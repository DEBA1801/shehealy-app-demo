import { Suspense } from 'react';
import { notFound } from 'next/navigation';

import { ChatScreenLoadingState } from '@/src/shared/components/AppLoadingStates';
import SaheliSessionPage from '@/src/features/patient/components/SaheliSessionPage';
import PatientPortalHeader from '@/src/features/patient/components/PatientPortalHeader';
import {
  getAssessmentSession,
  getFlowQuestionById,
} from '@/src/features/patient/lib/assessmentFlow';
import { mentalFlow } from '@/src/features/patient/lib/mentalFlow';
import {
  PatientAuthError,
  requirePatientFeatureAccess,
} from '@/src/features/patient/lib/patientAuth';
import { requirePatientPageSession } from '@/src/features/patient/lib/patientServerSession';
import type { InitialSaheliSessionData } from '@/src/features/patient/lib/patientPortalInitialState';

export const dynamic = 'force-dynamic';

type SaheliSessionRouteProps = {
  searchParams?: Promise<{
    session_id?: string;
  }>;
};

async function getInitialSaheliSessionData(
  userId: string,
  sessionId: string
): Promise<InitialSaheliSessionData | null> {
  try {
    await requirePatientFeatureAccess({
      userId,
      feature: 'chat',
    });
  } catch (error) {
    if (error instanceof PatientAuthError) {
      return null;
    }

    throw error;
  }

  const session = await getAssessmentSession(sessionId);

  if (!session || session.patient_user_id !== userId) {
    notFound();
  }

  const sessionMeta = {
    id: session.id,
    status: session.status ?? 'in_progress',
    started_at: session.started_at ?? null,
    last_activity_at: session.last_activity_at ?? null,
    completed_at: session.completed_at ?? null,
  };

  if ((session.status ?? 'in_progress') === 'completed' || !session.current_question_id) {
    return {
      session: {
        ...sessionMeta,
        status: session.status ?? 'completed',
      },
      done: true,
      question: null,
    };
  }

  const flowQuestionRecord = await getFlowQuestionById(session.current_question_id);

  if (!flowQuestionRecord) {
    notFound();
  }

  const question = mentalFlow.questions[flowQuestionRecord.question_key] ?? null;

  if (!question) {
    throw new Error('The current question is missing from the app flow definition.');
  }

  return {
    session: sessionMeta,
    done: false,
    question,
  };
}

async function SaheliSessionRouteContent({
  searchParams,
}: SaheliSessionRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const sessionId = resolvedSearchParams?.session_id?.trim();
  const nextPath = sessionId
    ? `/saheli-session?session_id=${encodeURIComponent(sessionId)}`
    : '/saheli-session';
  const { user } = await requirePatientPageSession(nextPath);
  const initialSessionDetail = sessionId
    ? await getInitialSaheliSessionData(user.id, sessionId)
    : null;

  return (
    <SaheliSessionPage
      initialAuthReady
      initialSessionDetail={initialSessionDetail}
    />
  );
}

export default function SaheliSessionRoute(props: SaheliSessionRouteProps) {
  return (
    <>
      <PatientPortalHeader />
      <Suspense
        fallback={
          <ChatScreenLoadingState
            eyebrow="Saheli Session"
            title="Preparing your guided check-in"
            body="Restoring your session and getting your next question ready."
          />
        }
      >
        <SaheliSessionRouteContent {...props} />
      </Suspense>
    </>
  );
}
