import { Suspense } from "react";

import { ChatScreenLoadingState } from "@/src/shared/components/AppLoadingStates";
import EivaChatPage from "@/src/features/healie/components/EivaChatPage";
import HealiePortalHeader from "@/src/features/healie/components/HealiePortalHeader";
import {
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import RequireAuthenticatedSession from "@/src/shared/components/RequireAuthenticatedSession";

export const dynamic = "force-dynamic";

type ChatRouteProps = {
  searchParams?: Promise<{
    assessment_session_id?: string;
    chat_session_id?: string;
    sync_guest?: string;
  }>;
};

import { getAccessTokenFromRequestCookies } from "@/src/shared/lib/serverSupabaseSession";

type ResolvedChatSearchParams =
  | Awaited<NonNullable<ChatRouteProps["searchParams"]>>
  | undefined;

function isGuestChatSession(
  resolvedSearchParams: ResolvedChatSearchParams,
  accessToken: string | null,
): boolean {
  return (
    !accessToken &&
    Boolean(
      resolvedSearchParams?.assessment_session_id === "guest-session" ||
      resolvedSearchParams?.chat_session_id === "guest-session" ||
      resolvedSearchParams?.assessment_session_id?.includes("guest") ||
        resolvedSearchParams?.chat_session_id?.includes("guest"),
    )
  );
}

async function ChatPageContent({
  accessToken,
  resolvedSearchParams,
}: {
  accessToken: string | null;
  resolvedSearchParams: ResolvedChatSearchParams;
}) {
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

  if (resolvedSearchParams?.sync_guest === "true") {
    search.set("sync_guest", "true");
  }

  const query = search.toString();
  const nextPath = query ? `/chat?${query}` : "/chat";

  if (isGuestChatSession(resolvedSearchParams, accessToken)) {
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

export default async function ChatPage({ searchParams }: ChatRouteProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const accessToken = await getAccessTokenFromRequestCookies();
  const isGuest = isGuestChatSession(resolvedSearchParams, accessToken);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {isGuest ? (
        <div className="mx-auto hidden w-[min(100%,1180px)] px-6 pt-5 md:block sm:px-8">
          <PublicSiteHeader
            navLinks={publicMarketingNavLinks}
            currentPath="/chat"
            forcePublicNav
          />
        </div>
      ) : (
        <div className="hidden md:block">
          <HealiePortalHeader />
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Suspense
          fallback={
            <ChatScreenLoadingState
              eyebrow="Eiva Chat"
              title="Preparing your conversation"
              body="Restoring your chat session and getting your support context ready."
            />
          }
        >
          <ChatPageContent
            accessToken={accessToken}
            resolvedSearchParams={resolvedSearchParams}
          />
        </Suspense>
      </div>
    </div>
  );
}
