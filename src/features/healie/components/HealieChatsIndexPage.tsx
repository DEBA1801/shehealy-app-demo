"use client";

import Link from "next/link";

import styles from "@/src/features/healie/components/HealiePortalPage.module.css";
import {
  PortalEmptyState,
  PortalLoadingState,
} from "@/src/features/healie/components/HealiePortalStates";
import type {
  HealieDashboardChat,
  HealiePaginatedCollection,
} from "@/src/features/healie/lib/healiePortal";
import { useHealiePaginatedCollection } from "@/src/features/healie/hooks";

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getChatTone(chat: HealieDashboardChat): string {
  if (chat.escalation_recommended) {
    return styles.chatCardElevated;
  }

  if (chat.severity === "low") {
    return styles.chatCardGentle;
  }

  return "";
}

type HealieChatsIndexPageProps = {
  initialChats?: HealiePaginatedCollection<HealieDashboardChat> | null;
};

export default function HealieChatsIndexPage({
  initialChats = null,
}: HealieChatsIndexPageProps) {
  const chats = useHealiePaginatedCollection<HealieDashboardChat>({
    endpoint: "/api/healie/chats",
    nextPath: "/healie/chats",
    limit: 6,
    initialData: initialChats ?? undefined,
    skipInitialFetchWhenSeeded: true,
  });

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={`${styles.hero} ${styles.dashboardHeroClean}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Chats</p>
            <h1 className={styles.title}>Eiva conversation history</h1>
            <p className={styles.body}>
              Revisit ongoing Eiva support, pick up older conversations, and
              notice which chats carried stronger follow-up signals over time.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/eiva-session">
              Start new check-in
            </Link>
            <Link className={styles.secondaryAction} href="/healie">
              Back to dashboard
            </Link>
          </div>
        </section>

        {chats.loading ? (
          <PortalLoadingState
            title="Loading chats"
            body="Pulling together your Eiva conversation history and recent signals."
          />
        ) : null}

        {!chats.loading && chats.error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Chats issue</h2>
            <p className={styles.sectionBody}>{chats.error}</p>
          </section>
        ) : null}

        {!chats.loading && !chats.error ? (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Eiva</p>
                <h2 className={styles.sectionTitle}>All conversations</h2>
              </div>
              <span className={styles.countPill}>{chats.total}</span>
            </div>

            <div className={styles.stack}>
              {chats.items.length > 0 ? (
                chats.items.map((chat) => (
                  <article
                    key={chat.id}
                    className={`${styles.itemCard} ${getChatTone(chat)}`.trim()}
                  >
                    <div className={styles.itemTop}>
                        <div className={styles.cardHeaderWithStatus}>
                          <div className={styles.cardStatusIndicatorWrap}>
                            {chat.escalation_recommended ? (
                              <span className={styles.alertIndicator} />
                            ) : (
                              <span className={styles.chatIndicator} />
                            )}
                            <h3 className={styles.itemTitle}>{chat.title}</h3>
                          </div>
                          <p className={styles.itemMeta}>
                            {chat.severity
                              ? `Risk signal: ${chat.severity}`
                              : "Supportive conversation"}{" "}
                            {chat.escalation_recommended
                              ? "• Follow-up advised"
                              : ""}
                          </p>
                        </div>
                      <span className={styles.itemStamp}>
                        {formatDateTime(
                          chat.last_message_at ?? chat.created_at,
                        )}
                      </span>
                    </div>

                    <div className={styles.itemSummaryQuote}>
                      <p className={styles.itemBody}>
                        {chat.preview ??
                          "This conversation is ready to reopen whenever you want to continue with Eiva."}
                      </p>
                    </div>

                    <div className={styles.inlineActions}>
                      <Link
                        className={styles.inlineLink}
                        href={`/chat?chat_session_id=${chat.id}`}
                      >
                        Continue chat
                      </Link>
                      {chat.escalation_recommended ? (
                        <Link
                          className={styles.inlineLinkMuted}
                          href={`/healie/healers?source=chat-index&chat_session_id=${chat.id}`}
                        >
                          Book a healer
                        </Link>
                      ) : null}
                    </div>
                  </article>
                ))
              ) : (
                <PortalEmptyState
                  title="No chat sessions yet"
                  body="Once you complete a check-in, your Eiva conversations will show up here for easy follow-up."
                  primaryHref="/eiva-session"
                  primaryLabel="Start check-in"
                  secondaryHref="/healie/reports"
                  secondaryLabel="View reports"
                />
              )}
            </div>

            {chats.hasMore ? (
              <div className={styles.sectionFooter}>
                <button
                  className={styles.inlineButton}
                  type="button"
                  onClick={() => {
                    void chats.loadMore();
                  }}
                  disabled={chats.loadingMore}
                >
                  {chats.loadingMore ? "Loading more..." : "Show more chats"}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
