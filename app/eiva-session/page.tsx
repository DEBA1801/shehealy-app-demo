import { Suspense } from "react";
import { notFound } from "next/navigation";

import { ChatScreenLoadingState } from "@/src/shared/components/AppLoadingStates";
import EivaSessionPage from "@/src/features/healie/components/EivaSessionPage";
import {
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import {
  getAssessmentSession,
  getFlowQuestionById,
} from "@/src/features/healie/lib/assessmentFlow";
import { mentalFlow } from "@/src/features/healie/lib/mentalFlow";
import {
  HealieAuthError,
  requireHealieFeatureAccess,
} from "@/src/features/healie/lib/healieAuth";
import { requireHealiePageSession } from "@/src/features/healie/lib/healieServerSession";
import type { InitialEivaSessionData } from "@/src/features/healie/lib/healiePortalInitialState";

export const dynamic = "force-dynamic";

type EivaSessionRouteProps = {
  searchParams?: Promise<{
    session_id?: string;
  }>;
};

async function getInitialEivaSessionData(
  userId: string,
  sessionId: string,
): Promise<InitialEivaSessionData | null> {
  try {
    await requireHealieFeatureAccess({
      userId,
      feature: "chat",
    });
  } catch (error) {
    if (error instanceof HealieAuthError) {
      return null;
    }

    throw error;
  }

  const session = await getAssessmentSession(sessionId);

  if (!session || session.healie_user_id !== userId) {
    notFound();
  }

  const sessionMeta = {
    id: session.id,
    status: session.status ?? "in_progress",
    started_at: session.started_at ?? null,
    last_activity_at: session.last_activity_at ?? null,
    completed_at: session.completed_at ?? null,
  };

  if (
    (session.status ?? "in_progress") === "completed" ||
    !session.current_question_id
  ) {
    return {
      session: {
        ...sessionMeta,
        status: session.status ?? "completed",
      },
      done: true,
      question: null,
    };
  }

  const flowQuestionRecord = await getFlowQuestionById(
    session.current_question_id,
  );

  if (!flowQuestionRecord) {
    notFound();
  }

  const question =
    mentalFlow.questions[flowQuestionRecord.question_key] ?? null;

  if (!question) {
    throw new Error(
      "The current question is missing from the app flow definition.",
    );
  }

  return {
    session: sessionMeta,
    done: false,
    question,
  };
}

import { getAccessTokenFromRequestCookies } from "@/src/shared/lib/serverSupabaseSession";

async function EivaSessionRouteContent({
  searchParams,
}: EivaSessionRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const sessionId = resolvedSearchParams?.session_id?.trim();
  const nextPath = sessionId
    ? `/eiva-session?session_id=${encodeURIComponent(sessionId)}`
    : "/eiva-session";

  const accessToken = await getAccessTokenFromRequestCookies();
  if (!accessToken) {
    return <EivaSessionPage guestMode={true} />;
  }

  const { user } = await requireHealiePageSession(nextPath);
  const initialSessionDetail = sessionId
    ? await getInitialEivaSessionData(user.id, sessionId)
    : null;

  return (
    <EivaSessionPage
      initialAuthReady
      initialSessionDetail={initialSessionDetail}
    />
  );
}

export default function EivaSessionRoute(props: EivaSessionRouteProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div className="mx-auto w-[min(100%,1180px)] px-6 pt-7 sm:px-8 [&_header]:mb-4">
        <PublicSiteHeader
          navLinks={publicMarketingNavLinks}
          currentPath="/eiva-session"
          forcePublicNav
        />
      </div>
      <div className="min-h-0 flex-1">
        <Suspense
          fallback={
            <ChatScreenLoadingState
              eyebrow="Eiva Session"
              title="Preparing your guided check-in"
              body="Restoring your session and getting your next question ready."
            />
          }
        >
          <EivaSessionRouteContent {...props} />
        </Suspense>
      </div>
    </div>
  );
}
