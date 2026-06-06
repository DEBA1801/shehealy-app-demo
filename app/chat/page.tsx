import { Suspense } from "react";

import { ChatScreenLoadingState } from "@/src/shared/components/AppLoadingStates";
import EivaChatPage from "@/src/features/patient/components/EivaChatPage";
import PatientPortalHeader from "@/src/features/patient/components/PatientPortalHeader";
import RequireAuthenticatedSession from "@/src/shared/components/RequireAuthenticatedSession";

export const dynamic = "force-dynamic";

type ChatRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
    chat_session_id?: string;
  }>;
};

async function ChatPageContent({ searchParams }: ChatRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const search = new URLSearchParams();

  if (resolvedSearchParams?.assessment_session_id) {
    search.set(
      "assessment_session_id",
      resolvedSearchParams.assessment_session_id,
    );
  }

  if (resolvedSearchParams?.chat_session_id) {
    search.set("chat_session_id", resolvedSearchParams.chat_session_id);
  }

  const query = search.toString();
  const nextPath = query ? `/chat?${query}` : "/chat";

  return (
    <RequireAuthenticatedSession
      nextPath={nextPath}
      authType="patient"
      fallback={
        <ChatScreenLoadingState
          eyebrow="Eiva Chat"
          title="Preparing your conversation"
          body="Restoring your chat session and getting your support context ready."
        />
      }
    >
      <EivaChatPage />
    </RequireAuthenticatedSession>
  );
}

export default function ChatPage(props: ChatRouteProps) {
  return (
    <>
      <PatientPortalHeader />
      <Suspense
        fallback={
          <ChatScreenLoadingState
            eyebrow="Eiva Chat"
            title="Preparing your conversation"
            body="Restoring your chat session and getting your support context ready."
          />
        }
      >
        <ChatPageContent {...props} />
      </Suspense>
    </>
  );
}
