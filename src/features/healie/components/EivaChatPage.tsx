"use client";

import Link from "next/link";
import {
  Fragment,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Info,
  LockKeyhole,
  MessageCircleHeart,
  MoreHorizontal,
  MoreVertical,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  X,
} from "lucide-react";

import styles from "@/src/features/healie/components/EivaChatPage.module.css";
import EivaMascot from "@/src/features/healie/components/EivaMascot";
import { getComposerEnterBehavior } from "@/src/features/healie/lib/eivaChatComposer";
import { buildGuestChatRequestContext } from "@/src/features/healie/lib/guestChatContext";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import { buildAssessmentSummary } from "@/src/shared/lib/assessmentSummary";
import { mentalFlow } from "@/src/features/healie/lib/mentalFlow";

const GUEST_MESSAGE_LIMIT = 15;

type EivaEntitlement = {
  canSendMessage: boolean;
  freeQuestionsUsed: number;
  freeQuestionsRemaining: number;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  offer: {
    code: "standard";
    name: "Standard";
    amountSubunits: 9900;
    currency: "INR";
    interval: "month";
  };
};

type RazorpaySubscriptionSuccess = {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
};

type RazorpaySubscriptionOptions = {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpaySubscriptionSuccess) => void;
  modal: { ondismiss: () => void };
};

type RazorpaySubscriptionInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    callback: (response: { error?: { description?: string } }) => void,
  ) => void;
};

type EivaRazorpayWindow = {
  Razorpay?: new (
    options: RazorpaySubscriptionOptions,
  ) => RazorpaySubscriptionInstance;
};

function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout is unavailable."));
  }

  if ((window as unknown as EivaRazorpayWindow).Razorpay) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Razorpay Checkout.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}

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
  sender_role: "assistant" | "healie";
  content: string;
  created_at: string;
  risk_level: string | null;
  escalation_recommended: boolean | null;
  content_json: {
    severity?: string;
    recommend_healer?: boolean;
    recommend_self_help?: boolean;
  } | null;
};

type MessageBlock =
  | { type: "paragraph"; content: string }
  | { type: "ordered-list"; items: string[] }
  | { type: "unordered-list"; items: string[] };

type MoodTone = "critical" | "low" | "steady" | "good" | "bright";

type MoodMeterState = {
  score: number;
  tone: MoodTone;
  label: string;
};

type HealerSupportSummary = {
  available_count: number;
  preview_healer: {
    name: string;
    photo_url: string | null;
  } | null;
};

type FeedbackType = "up" | "down";

type FeedbackModalState = {
  messageId: string;
  type: FeedbackType;
};

type FeedbackEntry = {
  type: FeedbackType;
  reasons: string[];
};

const POSITIVE_FEEDBACK_REASONS = [
  "Insightful and informative",
  "Followed instructions well",
  "Responsive and quick",
  "Polite and respectful",
  "Other",
];

const NEGATIVE_FEEDBACK_REASONS = [
  "Didn't make sense",
  "Kept repeating",
  "Felt judged or misunderstood",
  "Confusing",
  "Too complicated",
  "Not what I was looking for",
  "Other",
];

const CHAT_DISPLAY_TIME_ZONE = "Asia/Kolkata";

function formatMessageTimestamp(dateString: string | null): string {
  if (!dateString) {
    return "Not available";
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: CHAT_DISPLAY_TIME_ZONE,
  }).format(date);
}

function getLastAssistantMessage(
  messages: ChatMessageRecord[],
): ChatMessageRecord | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].sender_role === "assistant") {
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
  if (
    message?.content_json?.recommend_healer ||
    message?.escalation_recommended
  ) {
    return {
      title: "EIVA recommendation",
      body: "It may help to speak with an Eiva healer or a licensed mental health professional soon. You do not have to carry this alone.",
      toneClass: styles.statusHealer,
    };
  }

  if (message?.content_json?.recommend_self_help) {
    return {
      title: "Small support steps can help",
      body: "EIVA can stay with you here through grounding, reflection, and gentle next steps while you keep checking in with yourself.",
      toneClass: styles.statusSelfHelp,
    };
  }

  return {
    title: "Support is here",
    body: "EIVA will keep this space calm, supportive, and practical as the conversation unfolds.",
    toneClass: styles.statusNeutral,
  };
}

function countMatches(text: string, patterns: string[]): number {
  return patterns.reduce((total, pattern) => {
    const matches = text.match(new RegExp(`\\b${pattern}\\b`, "gi"));
    return total + (matches?.length ?? 0);
  }, 0);
}

function clampMoodScore(score: number): number {
  return Math.max(8, Math.min(96, Math.round(score)));
}

function deriveMoodMeterState(params: {
  chatSession: ChatSessionRecord | null;
  messages: ChatMessageRecord[];
}): MoodMeterState {
  const latestAssistantMessage = getLastAssistantMessage(params.messages);
  const recentHealieText = params.messages
    .filter((message) => message.sender_role === "healie")
    .slice(-4)
    .map((message) => message.content.toLowerCase())
    .join(" ");
  const summaryText = params.chatSession?.context_summary?.toLowerCase() ?? "";
  const combinedText = `${summaryText} ${recentHealieText}`.trim();

  const difficultPatterns = [
    "anxious",
    "anxiety",
    "panic",
    "overwhelm",
    "overwhelmed",
    "drained",
    "hopeless",
    "helpless",
    "lonely",
    "stuck",
    "scared",
    "afraid",
    "stress",
    "stressed",
    "sad",
    "crying",
    "tired",
    "exhausted",
    "numb",
    "angry",
  ];
  const positivePatterns = [
    "calm",
    "better",
    "relieved",
    "hopeful",
    "good",
    "okay",
    "ok",
    "grateful",
    "supported",
    "lighter",
    "stable",
    "rested",
    "confident",
    "clear",
  ];

  let score = 56;
  score -= countMatches(combinedText, difficultPatterns) * 4;
  score += countMatches(combinedText, positivePatterns) * 4;

  if (latestAssistantMessage?.content_json?.severity === "high") {
    score -= 18;
  } else if (latestAssistantMessage?.content_json?.severity === "low") {
    score += 12;
  }

  if (latestAssistantMessage?.content_json?.recommend_healer) {
    score -= 12;
  }

  if (latestAssistantMessage?.content_json?.recommend_self_help) {
    score += 6;
  }

  const clampedScore = clampMoodScore(score);

  if (clampedScore <= 24) {
    return {
      score: clampedScore,
      tone: "critical",
      label: "Needs extra care",
    };
  }

  if (clampedScore <= 42) {
    return {
      score: clampedScore,
      tone: "low",
      label: "Feeling low",
    };
  }

  if (clampedScore <= 60) {
    return {
      score: clampedScore,
      tone: "steady",
      label: "Holding steady",
    };
  }

  if (clampedScore <= 78) {
    return {
      score: clampedScore,
      tone: "good",
      label: "Feeling better",
    };
  }

  return {
    score: clampedScore,
    tone: "bright",
    label: "Feeling brighter",
  };
}

function getMoodToneClass(tone: MoodTone): string {
  switch (tone) {
    case "critical":
      return styles.moodMeterCritical;
    case "low":
      return styles.moodMeterLow;
    case "steady":
      return styles.moodMeterSteady;
    case "good":
      return styles.moodMeterGood;
    case "bright":
      return styles.moodMeterBright;
  }
}

function renderInlineFormatting(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

  return tokens
    .filter((token) => token.length > 0)
    .map((token, index) => {
      if (token.startsWith("**") && token.endsWith("**")) {
        return (
          <strong key={`strong-${index}`} className={styles.messageStrong}>
            {token.slice(2, -2)}
          </strong>
        );
      }

      if (token.startsWith("*") && token.endsWith("*")) {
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
  const lines = content.split("\n");
  const blocks: MessageBlock[] = [];
  let paragraphLines: string[] = [];

  function flushParagraph() {
    if (paragraphLines.length === 0) {
      return;
    }

    blocks.push({
      type: "paragraph",
      content: paragraphLines.join(" "),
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

        items.push(candidate.replace(/^\d+[.)]\s+/, ""));
        index += 1;
      }

      blocks.push({
        type: "ordered-list",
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

        items.push(candidate.replace(/^[-*]\s+/, ""));
        index += 1;
      }

      blocks.push({
        type: "unordered-list",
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
        if (block.type === "ordered-list") {
          return (
            <ol key={`ol-${blockIndex}`} className={styles.messageList}>
              {block.items.map((item, itemIndex) => (
                <li
                  key={`ol-item-${itemIndex}`}
                  className={styles.messageListItem}
                >
                  {renderInlineFormatting(item)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === "unordered-list") {
          return (
            <ul key={`ul-${blockIndex}`} className={styles.messageList}>
              {block.items.map((item, itemIndex) => (
                <li
                  key={`ul-item-${itemIndex}`}
                  className={styles.messageListItem}
                >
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

export default function EivaChatPage({
  guestMode = false,
}: {
  guestMode?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const assistantMessageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const hydratedChatSessionIdRef = useRef<string | null>(null);

  const [chatSession, setChatSession] = useState<ChatSessionRecord | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [healerSummary, setHealerSummary] =
    useState<HealerSupportSummary | null>(null);
  const [hasMounted, setHasMounted] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null,
  );
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(
    null,
  );
  const [selectedFeedbackReasons, setSelectedFeedbackReasons] = useState<
    string[]
  >([]);
  const [feedbackByMessageId, setFeedbackByMessageId] = useState<
    Record<string, FeedbackEntry>
  >({});
  const [syncingGuest, setSyncingGuest] = useState(false);
  const [isMoodPanelOpen, setIsMoodPanelOpen] = useState(false);
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false);
  const [entitlement, setEntitlement] = useState<EivaEntitlement | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    if (!draft && composerRef.current) {
      composerRef.current.style.height = "auto";
    }
  }, [draft]);

  useEffect(() => {
    if (!isMoodPanelOpen && !isChatMenuOpen) {
      return;
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMoodPanelOpen(false);
        setIsChatMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isChatMenuOpen, isMoodPanelOpen]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined") {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrapChat() {
      const chatSessionId = searchParams.get("chat_session_id");
      const assessmentSessionId = searchParams.get("assessment_session_id");

      setLoading(true);
      setError(null);

      if (guestMode) {
        try {
          const entitlementResponse = await fetch("/api/eiva/entitlement", {
            cache: "no-store",
          });
          const entitlementData = (await entitlementResponse.json()) as {
            entitlement?: EivaEntitlement;
            error?: string;
          };

          if (!entitlementResponse.ok || !entitlementData.entitlement) {
            throw new Error(
              entitlementData.error || "Failed to load EIVA access.",
            );
          }

          setEntitlement(entitlementData.entitlement);
          const cachedMessagesRaw = localStorage.getItem("guest_chat_messages");
          const cachedAnswersRaw = localStorage.getItem("guest_assessment_answers");

          if (cachedMessagesRaw) {
            setMessages(JSON.parse(cachedMessagesRaw));
            setChatSession({
              id: "guest-session",
              title: "EIVA Guest Chat",
              context_summary: "Guest check-in",
              status: "active",
              created_at: new Date().toISOString(),
              last_message_at: new Date().toISOString(),
            });
            setLoading(false);
            setAuthLoading(false);
            return;
          }

          if (!cachedAnswersRaw) {
            throw new Error("No check-in answers found. Please complete the assessment first.");
          }

          const rawAnswers = JSON.parse(cachedAnswersRaw);
          const answersList = Object.entries(rawAnswers).map(([key, val]) => {
            const question = mentalFlow.questions[key];
            let label = val;
            if (question) {
              if (question.type === "mcq" && question.options) {
                label = question.options.find((opt) => opt.value === val)?.label || val;
              } else if (question.type === "multi_select" && question.options) {
                try {
                  const parsed = JSON.parse(val as string);
                  if (Array.isArray(parsed)) {
                    label = parsed
                      .map((v) => question.options?.find((opt) => opt.value === v)?.label || v)
                      .join(" • ");
                  }
                } catch (e) {}
              }
            }
            return {
              response_value: {
                question_key: key,
                value: val as string,
                label: label as string,
                input_type: question?.type,
              },
              answered_at: new Date().toISOString(),
            };
          });

          const summary = buildAssessmentSummary(answersList);

          const res = await fetch("/api/guest/chat", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ assessmentSummary: summary }),
          });

          const data = await res.json();
          if (data.error) {
            throw new Error(data.error);
          }
          setEntitlement(data.entitlement);

          const welcomeMsg: ChatMessageRecord = {
            id: `guest-msg-welcome-${Date.now()}`,
            sender_role: "assistant",
            content: data.message,
            created_at: new Date().toISOString(),
            risk_level: data.result?.severity ?? "medium",
            escalation_recommended: data.result?.recommend_healer ?? false,
            content_json: data.result ?? null,
          };

          setMessages([welcomeMsg]);
          localStorage.setItem("guest_chat_messages", JSON.stringify([welcomeMsg]));
          setChatSession({
            id: "guest-session",
            title: "EIVA Guest Chat",
            context_summary: summary,
            status: "active",
            created_at: new Date().toISOString(),
            last_message_at: new Date().toISOString(),
          });
        } catch (caughtError) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Something went wrong while preparing the guest chat.",
          );
        } finally {
          setLoading(false);
          setAuthLoading(false);
        }
        return;
      }

      // Complete the guest save handoff before requiring a regular session id.
      const syncPending =
        searchParams.get("sync_guest") === "true" ||
        localStorage.getItem("guest_sync_pending") === "true";
      if (syncPending && !guestMode) {
        setSyncingGuest(true);
        try {
          const guestMessagesRaw = localStorage.getItem("guest_chat_messages");
          const guestAnswersRaw = localStorage.getItem("guest_assessment_answers");

          if (!guestMessagesRaw || !guestAnswersRaw) {
            throw new Error(
              "We could not find the guest conversation to save. Please return to the guest preview and try again.",
            );
          }

          const guestMessages = JSON.parse(guestMessagesRaw);
          const guestAnswers = JSON.parse(guestAnswersRaw);

          const syncData = await clientAuthedFetchJson<{
            chat_session_id?: string;
          }>("/api/chat/sync-guest", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            defaultErrorMessage:
              "We could not save your guest conversation.",
            body: JSON.stringify({
              messages: guestMessages,
              answers: guestAnswers,
            }),
          });

          if (!syncData.chat_session_id) {
            throw new Error("We could not save your guest conversation.");
          }

          localStorage.removeItem("guest_sync_pending");
          localStorage.removeItem("guest_chat_messages");
          localStorage.removeItem("guest_assessment_answers");
          localStorage.removeItem("guest_assessment_completed");

          router.replace(`/chat?chat_session_id=${syncData.chat_session_id}`);
          return;
        } catch (syncErr) {
          console.error("Guest sync failed:", syncErr);
          setError(
            syncErr instanceof Error
              ? syncErr.message
              : "We could not save your guest conversation.",
          );
          setLoading(false);
          setAuthLoading(false);
          return;
        } finally {
          setSyncingGuest(false);
        }
      }

      if (chatSessionId && hydratedChatSessionIdRef.current === chatSessionId) {
        if (active) {
          setLoading(false);
          setAuthLoading(false);
        }
        return;
      }

      try {
        const entitlementData = await clientAuthedFetchJson<{
          entitlement: EivaEntitlement;
        }>("/api/eiva/entitlement", {
          defaultErrorMessage: "Failed to load EIVA access.",
        });
        setEntitlement(entitlementData.entitlement);

        const chatNextPath = chatSessionId
          ? `/chat?chat_session_id=${chatSessionId}`
          : assessmentSessionId
            ? `/chat?assessment_session_id=${assessmentSessionId}`
            : "/chat";
        const authNext = `/auth?next=${encodeURIComponent(chatNextPath)}`;

        if (chatSessionId) {
          const data: {
            session: ChatSessionRecord;
            messages: ChatMessageRecord[];
          } = await clientAuthedFetchJson(
            `/api/chat/session?chat_session_id=${encodeURIComponent(chatSessionId)}`,
            {
              onMissingSession: () => {
                router.replace(authNext);
              },
              defaultErrorMessage: "Failed to load chat.",
            },
          );

          setChatSession(data.session);
          setMessages(data.messages);
          hydratedChatSessionIdRef.current = data.session.id;
          return;
        }

        if (assessmentSessionId) {
          const data: {
            session: ChatSessionRecord;
            messages: ChatMessageRecord[];
          } = await clientAuthedFetchJson("/api/chat/session", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            onMissingSession: () => {
              router.replace(authNext);
            },
            defaultErrorMessage: "Failed to prepare EIVA chat.",
            body: JSON.stringify({
              assessment_session_id: assessmentSessionId,
            }),
          });

          setChatSession(data.session);
          setMessages(data.messages);
          hydratedChatSessionIdRef.current = data.session.id;
          router.replace(`/chat?chat_session_id=${data.session.id}`);
          return;
        }

        throw new Error(
          "No assessment or chat session was provided. Start from the assessment flow first.",
        );
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while preparing the chat.",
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
  }, [guestMode, router, searchParams]);

  useEffect(() => {
    if (guestMode) {
      setHealerSummary(null);
      return;
    }
    let active = true;

    async function loadHealerSummary() {
      try {
        const data: {
          authenticated: true;
          available_count: number;
          preview_healer: {
            name: string;
            photo_url: string | null;
          } | null;
        } = await clientAuthedFetchJson("/api/healie/healers/summary", {
          onMissingSession: () => {
            router.replace("/auth?next=/chat");
          },
          defaultErrorMessage: "Failed to load healer support options.",
        });

        if (!active) {
          return;
        }

        setHealerSummary({
          available_count: data.available_count,
          preview_healer: data.preview_healer,
        });
      } catch {
        if (active) {
          setHealerSummary(null);
        }
      }
    }

    void loadHealerSummary();

    return () => {
      active = false;
    };
  }, [guestMode, router]);

  // WhatsApp-style: always scroll to the newest message at the bottom.
  // Uses "auto" (instant) on first paint and "smooth" for subsequent messages.
  const previousMessageCountRef = useRef(0);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const isInitialLoad = previousMessageCountRef.current === 0 && messages.length > 0;
    const hasNewMessages = messages.length > previousMessageCountRef.current;

    previousMessageCountRef.current = messages.length;

    if (isInitialLoad || hasNewMessages || sending) {
      // Use requestAnimationFrame so the DOM has rendered the new message nodes
      requestAnimationFrame(() => {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: isInitialLoad ? "auto" : "smooth",
        });
      });
    }
  }, [messages, loading, sending]);

  function registerAssistantMessageRef(
    messageId: string,
    element: HTMLDivElement | null,
  ) {
    if (!element) {
      assistantMessageRefs.current.delete(messageId);
      return;
    }

    assistantMessageRefs.current.set(messageId, element);
  }

  function getPreferredSpeechVoice(): SpeechSynthesisVoice | null {
    if (typeof window === "undefined") {
      return null;
    }

    const voices = window.speechSynthesis.getVoices();

    if (voices.length === 0) {
      return null;
    }

    const preferredVoice =
      voices.find((voice) =>
        /zira|samantha|female|woman|google uk english female/i.test(
          `${voice.name} ${voice.voiceURI}`,
        ),
      ) ??
      voices.find((voice) => /en-in|en-gb|en-us/i.test(voice.lang)) ??
      voices[0];

    return preferredVoice;
  }

  function handleSpeakMessage(messageId: string, content: string) {
    if (typeof window === "undefined" || !content.trim()) {
      return;
    }

    const speech = window.speechSynthesis;

    if (speakingMessageId === messageId) {
      speech.cancel();
      setSpeakingMessageId(null);
      return;
    }

    speech.cancel();

    const utterance = new SpeechSynthesisUtterance(
      getSpeakableMessageText(content),
    );
    const preferredVoice = getPreferredSpeechVoice();

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = "en-IN";
    }

    utterance.rate = 0.92;
    utterance.pitch = 1.08;
    utterance.onend = () => {
      setSpeakingMessageId(null);
    };
    utterance.onerror = () => {
      setSpeakingMessageId(null);
    };

    setSpeakingMessageId(messageId);
    speech.speak(utterance);
  }

  async function handleCopyMessage(messageId: string, content: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }

    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      window.setTimeout(() => {
        setCopiedMessageId((current) =>
          current === messageId ? null : current,
        );
      }, 1600);
    } catch {
      setCopiedMessageId(null);
    }
  }

  function openFeedbackModal(messageId: string, type: FeedbackType) {
    setFeedbackModal({ messageId, type });
    setSelectedFeedbackReasons([]);
  }

  function toggleFeedbackReason(reason: string) {
    setSelectedFeedbackReasons((current) =>
      current.includes(reason)
        ? current.filter((entry) => entry !== reason)
        : [...current, reason],
    );
  }

  function submitFeedback() {
    if (!feedbackModal) {
      return;
    }

    setFeedbackByMessageId((current) => ({
      ...current,
      [feedbackModal.messageId]: {
        type: feedbackModal.type,
        reasons: selectedFeedbackReasons,
      },
    }));
    setFeedbackModal(null);
    setSelectedFeedbackReasons([]);
  }

  function handleComposerKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) {
    const behavior = getComposerEnterBehavior({
      key: event.key,
      shiftKey: event.shiftKey,
      isComposing: event.nativeEvent.isComposing,
      keyCode: event.nativeEvent.keyCode,
    });

    if (behavior !== "send") {
      return;
    }

    event.preventDefault();
    void handleSendMessage();
  }

  function handleDraftChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    setDraft(event.target.value);
    event.target.style.height = "auto";
    event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
  }

  async function handleSendMessage() {
    if (!chatSession || !draft.trim() || sending) {
      return;
    }

    const pendingMessage: ChatMessageRecord = {
      id: `local-${Date.now()}`,
      sender_role: "healie",
      content: draft.trim(),
      created_at: new Date().toISOString(),
      risk_level: null,
      escalation_recommended: null,
      content_json: null,
    };

    setMessages((current) => [...current, pendingMessage]);
    setDraft("");
    setSending(true);
    setError(null);

    if (guestMode) {
      const guestUserMessageCount = messages.filter(m => m.sender_role === "healie").length;
      if (guestUserMessageCount >= GUEST_MESSAGE_LIMIT) {
        setSending(false);
        return;
      }

      try {
        const { chatHistory, conversationMemory } =
          buildGuestChatRequestContext([...messages, pendingMessage]);

        const res = await fetch("/api/guest/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assessmentSummary: chatSession.context_summary || "",
            chatHistory,
            conversationMemory,
          }),
        });

        const data = await res.json();
        if (data.error) {
          throw new Error(data.error);
        }
        setEntitlement(data.entitlement);

        const assistantMsg: ChatMessageRecord = {
          id: `guest-msg-reply-${Date.now()}`,
          sender_role: "assistant",
          content: data.message,
          created_at: new Date().toISOString(),
          risk_level: data.result?.severity ?? "medium",
          escalation_recommended: data.result?.recommend_healer ?? false,
          content_json: data.result ?? null,
        };

        const updatedMessages = [...messages, pendingMessage, assistantMsg];
        setMessages(updatedMessages);
        localStorage.setItem("guest_chat_messages", JSON.stringify(updatedMessages));
      } catch (caughtError) {
        setMessages((current) =>
          current.filter((entry) => entry.id !== pendingMessage.id),
        );
        setDraft(pendingMessage.content);
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while sending guest message.",
        );
      } finally {
        setSending(false);
      }
      return;
    }

    try {
      const data: {
        message: ChatMessageRecord;
        entitlement: EivaEntitlement;
      } = await clientAuthedFetchJson(
        "/api/chat/message",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          onMissingSession: () => {
            router.replace(
              `/auth?next=${encodeURIComponent(
                `/chat?chat_session_id=${chatSession.id}`,
              )}`,
            );
          },
          defaultErrorMessage: "Failed to send message to EIVA.",
          body: JSON.stringify({
            chat_session_id: chatSession.id,
            message: pendingMessage.content,
          }),
        },
      );
      setEntitlement(data.entitlement);

      setMessages((current) => {
        const withoutPending = current.filter(
          (entry) => entry.id !== pendingMessage.id,
        );
        return [...withoutPending, pendingMessage, data.message];
      });
    } catch (caughtError) {
      setMessages((current) =>
        current.filter((entry) => entry.id !== pendingMessage.id),
      );
      setDraft(pendingMessage.content);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while sending your message.",
      );
    } finally {
      setSending(false);
    }
  }

  function handleGuestLogin() {
    try {
      localStorage.setItem("guest_sync_pending", "true");
      router.push(`/auth?next=${encodeURIComponent("/chat?sync_guest=true")}`);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleStartSubscription() {
    if (guestMode || subscribing) {
      if (guestMode) {
        handleGuestLogin();
      }
      return;
    }

    setSubscribing(true);
    setSubscriptionError(null);

    try {
      const data = await clientAuthedFetchJson<{
        checkout: {
          subscriptionId: string;
          keyId: string;
          plan: EivaEntitlement["offer"];
        };
        prefill: { name: string; email: string; contact: string };
      }>("/api/eiva/subscription", {
        method: "POST",
        defaultErrorMessage: "Unable to start the Standard plan checkout.",
      });
      await loadRazorpayCheckout();

      const RazorpayConstructor = (window as unknown as EivaRazorpayWindow)
        .Razorpay;

      if (!RazorpayConstructor) {
        throw new Error("Razorpay Checkout is unavailable.");
      }

      const razorpay = new RazorpayConstructor({
        key: data.checkout.keyId,
        subscription_id: data.checkout.subscriptionId,
        name: "SheHealy",
        description: "EIVA Standard · ₹99/month",
        prefill: data.prefill,
        theme: { color: "#6f4aa5" },
        modal: {
          ondismiss: () => setSubscribing(false),
        },
        handler: (response) => {
          void (async () => {
            try {
              const verified = await clientAuthedFetchJson<{
                entitlement: EivaEntitlement;
              }>("/api/eiva/subscription/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                defaultErrorMessage:
                  "Unable to verify the Standard plan payment.",
                body: JSON.stringify(response),
              });
              setEntitlement(verified.entitlement);
              setSubscriptionError(null);
            } catch (caughtError) {
              setSubscriptionError(
                caughtError instanceof Error
                  ? caughtError.message
                  : "Unable to verify the Standard plan payment.",
              );
            } finally {
              setSubscribing(false);
            }
          })();
        },
      });

      razorpay.on("payment.failed", (response) => {
        setSubscriptionError(
          response.error?.description ||
            "The payment could not be completed. Please try again.",
        );
        setSubscribing(false);
      });
      razorpay.open();
    } catch (caughtError) {
      setSubscriptionError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to start the Standard plan checkout.",
      );
      setSubscribing(false);
    }
  }



  const latestAssistantMessage = useMemo(
    () => getLastAssistantMessage(messages),
    [messages],
  );
  const statusCopy = useMemo(
    () => getStatusCopy(latestAssistantMessage),
    [latestAssistantMessage],
  );
  const moodMeter = useMemo(
    () => deriveMoodMeterState({ chatSession, messages }),
    [chatSession, messages],
  );
  const shouldShowHealerBookingCta = Boolean(
    latestAssistantMessage?.content_json?.recommend_healer ||
    latestAssistantMessage?.escalation_recommended,
  );
  const healerBookingHref = chatSession?.id
    ? `/healie/healers?source=eiva-chat&chat_session_id=${encodeURIComponent(chatSession.id)}`
    : "/healie/healers?source=eiva-chat";
  const availableHealerCount = healerSummary?.available_count ?? 0;
  const healerCountText =
    healerSummary === null
      ? "Checking availability"
      : `${availableHealerCount} healer${availableHealerCount === 1 ? "" : "s"} available`;

  const guestUserMessageCount = useMemo(
    () => messages.filter((m) => m.sender_role === "healie").length,
    [messages]
  );
  const limitReached = entitlement
    ? !entitlement.canSendMessage
    : guestMode && guestUserMessageCount >= GUEST_MESSAGE_LIMIT;

  if (syncingGuest) {
    return (
      <main className={styles.shell}>
        <div className={styles.syncingScreen}>
          <div className={styles.syncingBox}>
            <EivaMascot tone="steady" size="lg" />
            <h2 className={styles.syncingTitle}>Saving your EIVA session...</h2>
            <p className={styles.syncingBody}>
              We are saving your guest check-in answers and messages to your SheHealy account. One moment...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!hasMounted) {
    return (
      <main className={styles.shell}>
        <div className={styles.layout}>
          <section className={styles.chatCard}>
            <header className={styles.chatAppHeader}>
              <span className={styles.headerIconButton} aria-hidden="true">
                <ArrowLeft size={20} />
              </span>
              <EivaMascot tone="steady" size="sm" />
              <div className={styles.chatIdentity}>
                <span className={styles.chatIdentityName}>Eiva</span>
                <span className={styles.chatIdentityStatus}>
                  Preparing your conversation
                </span>
              </div>
            </header>
            <div className={styles.emptyState}>
              <p>Preparing EIVA...</p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.chatCard} aria-label="Conversation with Eiva">
          <header className={styles.chatAppHeader}>
            <Link
              href={guestMode ? "/eiva" : "/healie"}
              className={styles.headerIconButton}
              aria-label={guestMode ? "Back to Eiva" : "Back to Healie"}
            >
              <ArrowLeft size={20} />
            </Link>

            <div className={styles.headerAvatar} aria-hidden="true">
              <EivaMascot tone={moodMeter.tone} size="sm" />
            </div>

            <div className={styles.chatIdentity}>
              <h1 className={styles.chatIdentityName}>Eiva</h1>
              <p className={styles.chatIdentityStatus}>
                <span className={styles.onlineDot} aria-hidden="true" />
                Here to support
              </p>
            </div>

            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${styles.moodChip} ${getMoodToneClass(moodMeter.tone)}`}
                onClick={() => {
                  setIsChatMenuOpen(false);
                  setIsMoodPanelOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={isMoodPanelOpen}
                aria-controls="eiva-mood-meter-dialog"
                aria-label={`Open Mood Meter. Current mood: ${moodMeter.label}, score ${moodMeter.score}`}
              >
                <span className={styles.moodChipLabel}>{moodMeter.label}</span>
                <span className={styles.moodChipScore}>{moodMeter.score}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>

              <div className={styles.chatMenuWrap}>
                <button
                  type="button"
                  className={styles.headerIconButton}
                  onClick={() => setIsChatMenuOpen((current) => !current)}
                  aria-expanded={isChatMenuOpen}
                  aria-haspopup="menu"
                  aria-controls="eiva-chat-menu"
                  aria-label="Open chat menu"
                >
                  <MoreVertical size={20} />
                </button>
                {isChatMenuOpen ? (
                  <div
                    id="eiva-chat-menu"
                    className={styles.chatMenu}
                    role="menu"
                  >
                    <button
                      type="button"
                      className={styles.chatMenuItem}
                      onClick={() => {
                        setIsChatMenuOpen(false);
                        router.push("/eiva-session");
                      }}
                      role="menuitem"
                    >
                      <RotateCcw size={17} aria-hidden="true" />
                      Start a new check-in
                    </button>
                    {guestMode ? (
                      <button
                        type="button"
                        className={styles.chatMenuItem}
                        onClick={() => {
                          setIsChatMenuOpen(false);
                          handleGuestLogin();
                        }}
                        role="menuitem"
                      >
                        <LockKeyhole size={17} aria-hidden="true" />
                        Save this conversation
                      </button>
                    ) : null}
                    <div className={styles.chatMenuNote}>
                      <Info size={16} aria-hidden="true" />
                      <span>
                        Eiva offers emotional support, not medical diagnosis.
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          {guestMode && !limitReached ? (
            <div className={styles.guestBanner}>
              <div className={styles.guestBannerCopy}>
                <LockKeyhole size={16} aria-hidden="true" />
                <span>Guest chat</span>
              </div>
              <button
                type="button"
                onClick={handleGuestLogin}
                className={styles.guestBannerAction}
              >
                Save chat
              </button>
            </div>
          ) : null}

          {!guestMode && shouldShowHealerBookingCta ? (
            <div className={styles.supportBanner}>
              <div className={styles.supportBannerCopy}>
                <MessageCircleHeart size={19} aria-hidden="true" />
                <div>
                  <strong>{statusCopy.title}</strong>
                  <span>{statusCopy.body}</span>
                </div>
              </div>
              <Link className={styles.supportBannerAction} href={healerBookingHref}>
                Book a healer
                <span>{healerCountText}</span>
              </Link>
            </div>
          ) : null}

          <div
            className={styles.messages}
            ref={messagesContainerRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
          >
            {loading ? (
              <div className={styles.emptyState}>
                <p>Preparing EIVA...</p>
              </div>
            ) : null}

            {!loading && error ? (
              <div className={styles.emptyState} role="alert">
                <p>{error}</p>
              </div>
            ) : null}

            {!loading && !error && messages.length === 0 ? (
              <div className={styles.emptyState}>
                <p>
                  No messages yet. The chat will appear here once the session is
                  ready.
                </p>
              </div>
            ) : null}

            {!loading && !error
              ? messages.map((message, index) => {
                  const isAssistant = message.sender_role === "assistant";
                  const isGrouped =
                    index > 0 &&
                    messages[index - 1]?.sender_role === message.sender_role;

                  return (
                    <div
                      key={message.id}
                      ref={
                        isAssistant
                          ? (element) =>
                              registerAssistantMessageRef(message.id, element)
                          : undefined
                      }
                      className={`${isAssistant ? styles.messageRowAssistant : styles.messageRowHealie} ${
                        isGrouped ? styles.messageRowGrouped : ""
                      }`}
                    >
                      {isAssistant ? (
                        <div
                          className={`${styles.messageAvatarWrap} ${
                            isGrouped ? styles.messageAvatarPlaceholder : ""
                          }`}
                        >
                          {!isGrouped ? (
                            <EivaMascot
                              tone={moodMeter.tone}
                              size="sm"
                              className={styles.eivaAvatar}
                            />
                          ) : null}
                        </div>
                      ) : null}
                      <div
                        className={
                          isAssistant
                            ? styles.messageStackAssistant
                            : styles.messageStackHealie
                        }
                      >
                        <div
                          className={
                            isAssistant
                              ? styles.messageBubbleAssistant
                              : styles.messageBubbleHealie
                          }
                        >
                          {isAssistant
                            ? renderAssistantMessageContent(message.content)
                            : message.content}
                        </div>
                        <div
                          className={
                            isAssistant
                              ? styles.messageMetaRow
                              : `${styles.messageMetaRow} ${styles.messageMetaRowHealie}`
                          }
                        >
                          <span className={styles.messageTime}>
                            {formatMessageTimestamp(message.created_at)}
                          </span>
                          {isAssistant ? (
                            <details className={styles.messageActionMenu}>
                              <summary
                                className={styles.messageActionSummary}
                                aria-label="Message actions"
                              >
                                <MoreHorizontal size={17} />
                              </summary>
                              <div className={styles.messageActionPopover}>
                                <button
                                  className={`${styles.messageActionButton} ${
                                    speakingMessageId === message.id
                                      ? styles.messageActionButtonActive
                                      : ""
                                  }`}
                                  type="button"
                                  onClick={() =>
                                    handleSpeakMessage(message.id, message.content)
                                  }
                                >
                                  <Volume2 size={15} />
                                  Read aloud
                                </button>
                                <button
                                  className={`${styles.messageActionButton} ${
                                    copiedMessageId === message.id
                                      ? styles.messageActionButtonActive
                                      : ""
                                  }`}
                                  type="button"
                                  onClick={() =>
                                    void handleCopyMessage(
                                      message.id,
                                      message.content,
                                    )
                                  }
                                >
                                  {copiedMessageId === message.id ? (
                                    <Check size={15} />
                                  ) : (
                                    <Copy size={15} />
                                  )}
                                  {copiedMessageId === message.id ? "Copied" : "Copy"}
                                </button>
                                <button
                                  className={`${styles.messageActionButton} ${
                                    feedbackByMessageId[message.id]?.type === "up"
                                      ? styles.messageActionButtonPositive
                                      : ""
                                  }`}
                                  type="button"
                                  onClick={() => openFeedbackModal(message.id, "up")}
                                >
                                  <ThumbsUp size={15} />
                                  Helpful
                                </button>
                                <button
                                  className={`${styles.messageActionButton} ${
                                    feedbackByMessageId[message.id]?.type === "down"
                                      ? styles.messageActionButtonNegative
                                      : ""
                                  }`}
                                  type="button"
                                  onClick={() =>
                                    openFeedbackModal(message.id, "down")
                                  }
                                >
                                  <ThumbsDown size={15} />
                                  Not helpful
                                </button>
                              </div>
                            </details>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              : null}

            {!loading && !error && sending ? (
              <div className={styles.messageRowAssistant}>
                <div className={styles.messageAvatarWrap}>
                  <EivaMascot
                    tone={moodMeter.tone}
                    size="sm"
                    className={styles.eivaAvatar}
                  />
                </div>
                <div className={styles.messageStackAssistant}>
                  <div
                    className={`${styles.messageBubbleAssistant} ${styles.thinkingBubble}`}
                    role="status"
                    aria-label="Eiva is thinking"
                  >
                    <span className={styles.thinkingDots}>
                      <span />
                      <span />
                      <span />
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className={styles.composer}>
            {limitReached ? (
              <div className={styles.limitOverlay}>
                <div className={styles.limitBox}>
                  <div className={styles.limitPlanIcon} aria-hidden="true">
                    <CreditCard size={18} />
                  </div>
                  <div className={styles.limitCopy}>
                    <h3 className={styles.limitTitle}>
                      Continue with EIVA Standard
                    </h3>
                    <p className={styles.limitBody}>
                      You&apos;ve used your 15 free questions. Get unlimited
                      EIVA conversations for <strong>₹99/month</strong>.
                    </p>
                    <span className={styles.limitRenewal}>
                      Monthly auto-renewal · Cancel anytime
                    </span>
                    {subscriptionError ? (
                      <span className={styles.limitError} role="alert">
                        {subscriptionError}
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.limitActions}>
                    <button
                      type="button"
                      onClick={() => void handleStartSubscription()}
                      className={styles.limitLoginButton}
                      disabled={subscribing}
                    >
                      {subscribing
                        ? "Opening checkout..."
                        : guestMode
                          ? "Sign up to subscribe"
                          : "Subscribe for ₹99/month"}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.inputWrap}>
                <div className={styles.composerSurface}>
                  <textarea
                    ref={composerRef}
                    className={styles.textArea}
                    value={draft}
                    onChange={handleDraftChange}
                    onKeyDown={handleComposerKeyDown}
                    placeholder="Message Eiva"
                    aria-label="Message Eiva"
                    rows={1}
                    disabled={
                      loading ||
                      authLoading ||
                      Boolean(error) ||
                      sending ||
                      !chatSession
                    }
                  />
                  <button
                    className={styles.sendButton}
                    type="button"
                    onClick={() => void handleSendMessage()}
                    aria-label={sending ? "Eiva is thinking" : "Send message"}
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
                      <span className={styles.sendThinkingDots} aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : (
                      <Send size={19} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className={styles.composerMeta}>
                  <span>
                    Eiva is SheHealy&apos;s Emotionally Intelligent Virtual
                    Assistant and is here only to provide support. EIVA does not
                    provide any diagnosis
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {isMoodPanelOpen ? (
        <div
          className={styles.sheetBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsMoodPanelOpen(false);
            }
          }}
        >
          <section
            id="eiva-mood-meter-dialog"
            className={styles.moodSheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="eiva-mood-meter-title"
          >
            <div className={styles.sheetHandle} aria-hidden="true" />
            <button
              type="button"
              className={styles.sheetCloseButton}
              onClick={() => setIsMoodPanelOpen(false)}
              aria-label="Close Mood Meter"
            >
              <X size={19} />
            </button>
            <div className={styles.moodSheetHeader}>
              <div className={styles.moodMeterFaceWrap} aria-hidden="true">
                <EivaMascot tone={moodMeter.tone} size="lg" />
              </div>
              <div>
                <p className={styles.eyebrow}>Eiva reflection</p>
                <h2 id="eiva-mood-meter-title" className={styles.moodSheetTitle}>
                  Mood Meter
                </h2>
              </div>
            </div>
            <section
              className={`${styles.moodMeterCard} ${getMoodToneClass(moodMeter.tone)}`}
              aria-label={`Mood meter score ${moodMeter.score} out of 100`}
            >
              <div className={styles.moodMeterContent}>
                <div className={styles.moodMeterHeader}>
                  <span className={styles.moodMeterTitle}>{moodMeter.label}</span>
                  <span className={styles.moodMeterScore}>{moodMeter.score}</span>
                </div>
                <div className={styles.moodMeterTrack} aria-hidden="true">
                  <div
                    className={styles.moodMeterFill}
                    style={{ width: `${moodMeter.score}%` }}
                  />
                </div>
                <p className={styles.moodMeterLabel}>
                  This reflects themes in your check-in and recent messages. It
                  is not a diagnosis or clinical score.
                </p>
              </div>
            </section>
          </section>
        </div>
      ) : null}

      {feedbackModal ? (
        <div className={styles.feedbackModalBackdrop} role="presentation">
          <div
            className={styles.feedbackModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="eiva-feedback-title"
          >
            <button
              className={styles.feedbackCloseButton}
              type="button"
              onClick={() => {
                setFeedbackModal(null);
                setSelectedFeedbackReasons([]);
              }}
              aria-label="Close feedback dialog"
            >
              <X size={18} />
            </button>

            <h2 id="eiva-feedback-title" className={styles.feedbackTitle}>
              {feedbackModal.type === "up"
                ? "What did you find most useful?"
                : "What went wrong?"}
            </h2>

            <div className={styles.feedbackReasonGrid}>
              {(feedbackModal.type === "up"
                ? POSITIVE_FEEDBACK_REASONS
                : NEGATIVE_FEEDBACK_REASONS
              ).map((reason) => (
                <button
                  key={reason}
                  className={`${styles.feedbackReasonChip} ${
                    selectedFeedbackReasons.includes(reason)
                      ? styles.feedbackReasonChipSelected
                      : ""
                  }`}
                  type="button"
                  onClick={() => toggleFeedbackReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>

            <button
              className={styles.feedbackSubmitButton}
              type="button"
              onClick={submitFeedback}
            >
              Submit
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function getSpeakableMessageText(content: string): string {
  return content
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^\d+[.)]\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}
