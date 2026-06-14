import { Suspense } from "react";

import { ChatScreenLoadingState } from "@/src/shared/components/AppLoadingStates";
import EivaChatPage from "@/src/features/healie/components/EivaChatPage";
import HealiePortalHeader from "@/src/features/healie/components/HealiePortalHeader";
import RequireAuthenticatedSession from "@/src/shared/components/RequireAuthenticatedSession";

export const dynamic = "force-dynamic";

type ChatRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
    chat_session_id?: string;
  }>;
};

import { getAccessTokenFromRequestCookies } from "@/src/shared/lib/serverSupabaseSession";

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

  const accessToken = await getAccessTokenFromRequestCookies();
  const isGuestMode =
    !accessToken &&
    (resolvedSearchParams?.assessment_session_id === "guest-session" ||
      resolvedSearchParams?.chat_session_id === "guest-session" ||
      searchParams !== undefined); // Wait, searchParams guest=true check is cleaner:
      // resolvedSearchParams?.assessment_session_id === "guest-session" || resolvedSearchParams?.chat_session_id === "guest-session" || resolvedSearchParams?.assessment_session_id?.includes("guest")

  const isGuest =
    !accessToken &&
    (resolvedSearchParams?.assessment_session_id === "guest-session" ||
      resolvedSearchParams?.chat_session_id === "guest-session" ||
      resolvedSearchParams?.assessment_session_id?.includes("guest") ||
      resolvedSearchParams?.chat_session_id?.includes("guest"));

  if (isGuest) {
    return <EivaChatPage guestMode={true} />;
  }

  return (
    <RequireAuthenticatedSession
      nextPath={nextPath}
      authType="healie"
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
      <HealiePortalHeader />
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
