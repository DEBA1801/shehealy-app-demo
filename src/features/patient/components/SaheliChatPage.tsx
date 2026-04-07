'use client';

import Link from 'next/link';
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/patient/components/SaheliChatPage.module.css';

type ChatSessionRecord = {
  id: string;
  title: string | null;
  context_summary: string | null;
  status: string | null;
  created_at: string;
  last_message_at: string | null;
};

type ChatMessageRecord = {
  id: string;
  sender_role: 'assistant' | 'patient';
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
  content_json: {
    severity?: string;
    recommend_doctor?: boolean;
    recommend_self_help?: boolean;
  } | null;
};

type ChatSessionApiResponse =
  | {
      session: ChatSessionRecord;
      messages: ChatMessageRecord[];
    }
  | {
      error: string;
    };

type ChatMessageApiResponse =
  | {
      message: ChatMessageRecord;
    }
  | {
      error: string;
    };

type MessageBlock =
  | { type: 'paragraph'; content: string }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'unordered-list'; items: string[] };

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return 'Not available';
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getLastAssistantMessage(messages: ChatMessageRecord[]): ChatMessageRecord | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].sender_role === 'assistant') {
      return messages[index];
    }
  }

  return null;
}

function getStatusCopy(message: ChatMessageRecord | null): {
  title: string;
  body: string;
  toneClass: string;
} {
  if (message?.content_json?.recommend_doctor || message?.escalation_recommended) {
    return {
      title: 'Professional support may help',
      body:
        'Saheli is hearing signs that deserve extra care. It would be good to connect this user with a SheHealy doctor or another licensed mental health professional soon.',
      toneClass: styles.statusDoctor,
    };
  }

  if (message?.content_json?.recommend_self_help) {
    return {
      title: 'Good fit for self-help support',
      body:
        'This conversation currently looks appropriate for gentle self-help steps, continued chat support, and reflection tools while keeping an eye on how things evolve.',
      toneClass: styles.statusSelfHelp,
    };
  }

  return {
    title: 'Supportive conversation in progress',
    body:
      'Saheli will keep the tone calm and non-judgmental, validate feelings first, and suggest next steps without making medical diagnoses.',
    toneClass: styles.statusNeutral,
  };
}

function renderInlineFormatting(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

  return tokens
    .filter((token) => token.length > 0)
    .map((token, index) => {
      if (token.startsWith('**') && token.endsWith('**')) {
        return (
          <strong key={`strong-${index}`} className={styles.messageStrong}>
            {token.slice(2, -2)}
          </strong>
        );
      }

      if (token.startsWith('*') && token.endsWith('*')) {
        return (
          <em key={`em-${index}`} className={styles.messageEmphasis}>
            {token.slice(1, -1)}
          </em>
        );
      }

      return <Fragment key={`text-${index}`}>{token}</Fragment>;
    });
}

function parseMessageBlocks(content: string): MessageBlock[] {
  const lines = content.split('\n');
  const blocks: MessageBlock[] = [];
  let paragraphLines: string[] = [];

  function flushParagraph() {
    if (paragraphLines.length === 0) {
      return;
    }

    blocks.push({
      type: 'paragraph',
      content: paragraphLines.join(' '),
    });
    paragraphLines = [];
  }

  for (let index = 0; index < lines.length; index += 1) {
    const trimmedLine = lines[index].trim();

    if (!trimmedLine) {
      flushParagraph();
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmedLine)) {
      flushParagraph();
      const items: string[] = [];

      while (index < lines.length) {
        const candidate = lines[index].trim();

        if (!/^\d+[.)]\s+/.test(candidate)) {
          index -= 1;
          break;
        }

        items.push(candidate.replace(/^\d+[.)]\s+/, ''));
        index += 1;
      }

      blocks.push({
        type: 'ordered-list',
        items,
      });
      continue;
    }

    if (/^[-*]\s+/.test(trimmedLine)) {
      flushParagraph();
      const items: string[] = [];

      while (index < lines.length) {
        const candidate = lines[index].trim();

        if (!/^[-*]\s+/.test(candidate)) {
          index -= 1;
          break;
        }

        items.push(candidate.replace(/^[-*]\s+/, ''));
        index += 1;
      }

      blocks.push({
        type: 'unordered-list',
        items,
      });
      continue;
    }

    paragraphLines.push(trimmedLine);
  }

  flushParagraph();
  return blocks;
}

function renderAssistantMessageContent(content: string): ReactNode {
  const blocks = parseMessageBlocks(content);

  return (
    <div className={styles.messageContent}>
      {blocks.map((block, blockIndex) => {
        if (block.type === 'ordered-list') {
          return (
            <ol key={`ol-${blockIndex}`} className={styles.messageList}>
              {block.items.map((item, itemIndex) => (
                <li key={`ol-item-${itemIndex}`} className={styles.messageListItem}>
                  {renderInlineFormatting(item)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'unordered-list') {
          return (
            <ul key={`ul-${blockIndex}`} className={styles.messageList}>
              {block.items.map((item, itemIndex) => (
                <li key={`ul-item-${itemIndex}`} className={styles.messageListItem}>
                  {renderInlineFormatting(item)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${blockIndex}`} className={styles.messageParagraph}>
            {renderInlineFormatting(block.content)}
          </p>
        );
      })}
    </div>
  );
}

export default function SaheliChatPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const assistantMessageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const previousLastAssistantMessageIdRef = useRef<string | null>(null);
  const hydratedChatSessionIdRef = useRef<string | null>(null);

  const [chatSession, setChatSession] = useState<ChatSessionRecord | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function bootstrapChat() {
      const chatSessionId = searchParams.get('chat_session_id');
      const assessmentSessionId = searchParams.get('assessment_session_id');

      setLoading(true);
      setError(null);

      if (
        chatSessionId &&
        hydratedChatSessionIdRef.current === chatSessionId
      ) {
        if (active) {
          setLoading(false);
          setAuthLoading(false);
        }
        return;
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(
            `/auth?next=${encodeURIComponent(
              chatSessionId
                ? `/chat?chat_session_id=${chatSessionId}`
                : '/chat'
            )}`
          );
          return;
        }

        if (chatSessionId) {
          const response = await fetch(
            `/api/chat/session?chat_session_id=${encodeURIComponent(chatSessionId)}`,
            {
              headers: {
                Authorization: `Bearer ${session.access_token}`,
              },
            }
          );
          const data = (await response.json()) as ChatSessionApiResponse;

          if (!response.ok || 'error' in data) {
            throw new Error('error' in data ? data.error : 'Failed to load chat.');
          }

          setChatSession(data.session);
          setMessages(data.messages);
          hydratedChatSessionIdRef.current = data.session.id;
          return;
        }

        if (assessmentSessionId) {
          const response = await fetch('/api/chat/session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              assessment_session_id: assessmentSessionId,
            }),
          });

          const data = (await response.json()) as ChatSessionApiResponse;

          if (!response.ok || 'error' in data) {
            throw new Error(
              'error' in data ? data.error : 'Failed to prepare Saheli chat.'
            );
          }

          setChatSession(data.session);
          setMessages(data.messages);
          hydratedChatSessionIdRef.current = data.session.id;
          router.replace(`/chat?chat_session_id=${data.session.id}`);
          return;
        }

        throw new Error(
          'No assessment or chat session was provided. Start from the assessment flow first.'
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while preparing the chat.'
        );
      } finally {
        if (active) {
          setLoading(false);
          setAuthLoading(false);
        }
      }
    }

    void bootstrapChat();

    return () => {
      active = false;
    };
  }, [router, searchParams]);

  useEffect(() => {
    const latestAssistantMessage = getLastAssistantMessage(messages);

    if (!latestAssistantMessage) {
      previousLastAssistantMessageIdRef.current = null;
      return;
    }

    if (previousLastAssistantMessageIdRef.current === null) {
      previousLastAssistantMessageIdRef.current = latestAssistantMessage.id;
      return;
    }

    if (previousLastAssistantMessageIdRef.current === latestAssistantMessage.id) {
      return;
    }

    const container = messagesContainerRef.current;
    const target = assistantMessageRefs.current.get(latestAssistantMessage.id);

    previousLastAssistantMessageIdRef.current = latestAssistantMessage.id;

    if (!container || !target) {
      return;
    }

    const topOffset = 12;
    const nextScrollTop = target.offsetTop - container.offsetTop - topOffset;

    container.scrollTo({
      top: Math.max(0, nextScrollTop),
      behavior: 'auto',
    });
  }, [messages]);

  function registerAssistantMessageRef(messageId: string, element: HTMLDivElement | null) {
    if (!element) {
      assistantMessageRefs.current.delete(messageId);
      return;
    }

    assistantMessageRefs.current.set(messageId, element);
  }

  async function handleSendMessage() {
    if (!chatSession || !draft.trim() || sending) {
      return;
    }

    const pendingMessage: ChatMessageRecord = {
      id: `local-${Date.now()}`,
      sender_role: 'patient',
      content: draft.trim(),
      created_at: new Date().toISOString(),
      risk_level: null,
      escalation_recommended: null,
      content_json: null,
    };

    setMessages((current) => [...current, pendingMessage]);
    setDraft('');
    setSending(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.replace(
          `/auth?next=${encodeURIComponent(
            `/chat?chat_session_id=${chatSession.id}`
          )}`
        );
        throw new Error('Please sign in again to continue the chat.');
      }

      const response = await fetch('/api/chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          chat_session_id: chatSession.id,
          message: pendingMessage.content,
        }),
      });

      const data = (await response.json()) as ChatMessageApiResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to send message to Saheli.'
        );
      }

      setMessages((current) => {
        const withoutPending = current.filter((entry) => entry.id !== pendingMessage.id);
        return [...withoutPending, pendingMessage, data.message];
      });
    } catch (caughtError) {
      setMessages((current) =>
        current.filter((entry) => entry.id !== pendingMessage.id)
      );
      setDraft(pendingMessage.content);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while sending your message.'
      );
    } finally {
      setSending(false);
    }
  }

  const latestAssistantMessage = useMemo(
    () => getLastAssistantMessage(messages),
    [messages]
  );
  const statusCopy = useMemo(
    () => getStatusCopy(latestAssistantMessage),
    [latestAssistantMessage]
  );
  const shouldShowDoctorBookingCta = Boolean(
    latestAssistantMessage?.content_json?.recommend_doctor ||
      latestAssistantMessage?.escalation_recommended
  );
  const doctorBookingHref = chatSession?.id
    ? `/patient/doctors?source=saheli-chat&chat_session_id=${encodeURIComponent(chatSession.id)}`
    : '/patient/doctors?source=saheli-chat';

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <aside className={styles.rail}>
          <div>
            <p className={styles.eyebrow}>Saheli</p>
            <h1 className={styles.title}>AI support after the check-in</h1>
            <p className={styles.body}>
              This is the ongoing conversation space after the assessment. Saheli
              uses the emotional check-in as context and keeps supporting the user
              in a calm, human way.
            </p>
          </div>

          <div className={styles.metaStack}>
            <div className={`${styles.statusCard} ${statusCopy.toneClass}`}>
              <h2 className={styles.statusTitle}>{statusCopy.title}</h2>
              <p className={styles.statusText}>{statusCopy.body}</p>
              {shouldShowDoctorBookingCta ? (
                <div className={styles.statusActions}>
                  <Link className={styles.statusLinkPrimary} href={doctorBookingHref}>
                    Book a doctor
                  </Link>
                  <Link className={styles.statusLinkSecondary} href="/patient">
                    Back to portal
                  </Link>
                </div>
              ) : null}
            </div>

            <div className={styles.metaCard}>
              <span className={styles.metaLabel}>Chat Session</span>
              <p className={styles.metaValue}>
                {chatSession?.id ?? 'Preparing session...'}
              </p>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.metaLabel}>Last Activity</span>
              <p className={styles.metaValue}>
                {formatDateTime(chatSession?.last_message_at ?? null)}
              </p>
            </div>
          </div>
        </aside>

        <section className={styles.chatCard}>
          <header className={styles.chatHeader}>
            <div>
              <h2 className={styles.chatTitle}>
                {chatSession?.title ?? 'Saheli support chat'}
              </h2>
              <p className={styles.chatSubtext}>
                Supportive guidance, gentle reflection, and escalation when extra
                help feels important.
              </p>
            </div>

            {latestAssistantMessage?.content_json?.severity ? (
              <span className={styles.pill}>
                Severity: {latestAssistantMessage.content_json.severity}
              </span>
            ) : null}
          </header>

          <div className={styles.messages} ref={messagesContainerRef}>
            {loading ? (
              <div className={styles.emptyState}>
                <p>Preparing Saheli...</p>
              </div>
            ) : null}

            {!loading && error ? (
              <div className={styles.emptyState}>
                <p>{error}</p>
              </div>
            ) : null}

            {!loading && !error && messages.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No messages yet. The chat will appear here once the session is ready.</p>
              </div>
            ) : null}

            {!loading && !error
              ? messages.map((message) => (
                  <div
                    key={message.id}
                    ref={
                      message.sender_role === 'assistant'
                        ? (element) => registerAssistantMessageRef(message.id, element)
                        : undefined
                    }
                    className={
                      message.sender_role === 'assistant'
                        ? styles.messageRowAssistant
                        : styles.messageRowPatient
                    }
                  >
                    <div
                      className={
                        message.sender_role === 'assistant'
                          ? styles.messageBubbleAssistant
                          : styles.messageBubblePatient
                      }
                    >
                      <span
                        className={
                          message.sender_role === 'assistant'
                            ? styles.messageMeta
                            : `${styles.messageMeta} ${styles.messageMetaPatient}`
                        }
                      >
                        {message.sender_role === 'assistant' ? 'Saheli' : 'User'}
                      </span>
                      {message.sender_role === 'assistant'
                        ? renderAssistantMessageContent(message.content)
                        : message.content}
                    </div>
                  </div>
                ))
              : null}

            {!loading && !error && sending ? (
              <div className={styles.messageRowAssistant}>
                <div
                  className={`${styles.messageBubbleAssistant} ${styles.thinkingBubble}`}
                >
                  <span className={styles.messageMeta}>Saheli</span>
                  <span className={styles.thinkingText}>
                    Saheli is thinking
                    <span className={styles.thinkingDots}>
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          <div className={styles.composer}>
            <div className={styles.inputWrap}>
              <textarea
                className={styles.textArea}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              placeholder="Share what has been feeling heavy, confusing, or hard to carry lately."
                disabled={
                  loading || authLoading || Boolean(error) || sending || !chatSession
                }
              />

              <div className={styles.actions}>
                <p className={styles.helperText}>
                  Saheli should support, not diagnose. If the conversation sounds
                  high concern, she will encourage professional care.
                </p>

                <div className={styles.buttonRow}>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={() => router.push('/saheli-session')}
                    disabled={sending}
                  >
                    Start new session
                  </button>
                  <button
                    className={styles.primaryButton}
                    type="button"
                    onClick={() => void handleSendMessage()}
                    disabled={
                      loading ||
                      authLoading ||
                      Boolean(error) ||
                      sending ||
                      !chatSession ||
                      draft.trim().length === 0
                    }
                  >
                    {sending ? (
                      <span className={styles.buttonThinkingText}>
                        Saheli is thinking
                      </span>
                    ) : (
                      'Send message'
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
