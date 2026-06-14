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
import { Check, Copy, ThumbsDown, ThumbsUp, Volume2, X } from "lucide-react";

import styles from "@/src/features/healie/components/EivaChatPage.module.css";
import EivaMascot from "@/src/features/healie/components/EivaMascot";
import { getComposerEnterBehavior } from "@/src/features/healie/lib/eivaChatComposer";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import { buildAssessmentSummary } from "@/src/shared/lib/assessmentSummary";
import { mentalFlow } from "@/src/features/healie/lib/mentalFlow";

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

type HealieProfileSummary = {
  full_name: string | null;
  photo_url: string | null;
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
    day: "numeric",
    month: "short",
    year: "numeric",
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
  initialAuthReady = false,
  initialSessionDetail = null,
  guestMode = false,
}: {
  initialAuthReady?: boolean;
  initialSessionDetail?: any;
  guestMode?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const assistantMessageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const previousLastAssistantMessageIdRef = useRef<string | null>(null);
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
  const [healieProfile, setHealieProfile] =
    useState<HealieProfileSummary | null>(null);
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

  useEffect(() => {
    setHasMounted(true);
  }, []);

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

      // Check for guest sync pending before fetching regular sessions
      const syncPending = localStorage.getItem("guest_sync_pending") === "true";
      if (syncPending && !guestMode) {
        setSyncingGuest(true);
        try {
          const guestMessagesRaw = localStorage.getItem("guest_chat_messages");
          const guestAnswersRaw = localStorage.getItem("guest_assessment_answers");

          if (guestMessagesRaw && guestAnswersRaw) {
            const guestMessages = JSON.parse(guestMessagesRaw);
            const guestAnswers = JSON.parse(guestAnswersRaw);

            const syncRes = await fetch("/api/chat/sync-guest", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                messages: guestMessages,
                answers: guestAnswers,
              }),
            });

            const syncData = await syncRes.json();
            if (syncData.chat_session_id) {
              localStorage.removeItem("guest_sync_pending");
              localStorage.removeItem("guest_chat_messages");
              localStorage.removeItem("guest_assessment_answers");
              localStorage.removeItem("guest_assessment_completed");

              setSyncingGuest(false);
              router.replace(`/chat?chat_session_id=${syncData.chat_session_id}`);
              return;
            }
          }
        } catch (syncErr) {
          console.error("Guest sync failed:", syncErr);
        } finally {
          localStorage.removeItem("guest_sync_pending");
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
  }, [router, searchParams]);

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
  }, [router]);

  useEffect(() => {
    if (guestMode) {
      setHealieProfile({
        full_name: "Guest Explorer",
        photo_url: null,
      });
      return;
    }
    let active = true;

    async function loadHealieProfile() {
      try {
        const data: {
          authenticated: true;
          user?: {
            full_name: string | null;
          };
          profile?: {
            photo_url: string | null;
          } | null;
        } = await clientAuthedFetchJson("/api/healie/me", {
          onMissingSession: () => {
            router.replace("/auth?next=/chat");
          },
          defaultErrorMessage: "Failed to load your profile.",
        });

        if (!active) {
          return;
        }

        setHealieProfile({
          full_name: data.user?.full_name ?? null,
          photo_url: data.profile?.photo_url ?? null,
        });
      } catch {
        if (active) {
          setHealieProfile(null);
        }
      }
    }

    void loadHealieProfile();

    return () => {
      active = false;
    };
  }, [router]);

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

    if (
      previousLastAssistantMessageIdRef.current === latestAssistantMessage.id
    ) {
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
      behavior: "auto",
    });
  }, [messages]);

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
      if (guestUserMessageCount >= 3) {
        setSending(false);
        return;
      }

      try {
        const formattedHistory = [...messages, pendingMessage].map((msg) => ({
          role: msg.sender_role === "healie" ? ("user" as const) : ("assistant" as const),
          content: msg.content.trim(),
        }));

        const res = await fetch("/api/guest/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assessmentSummary: chatSession.context_summary || "",
            chatHistory: formattedHistory,
          }),
        });

        const data = await res.json();
        if (data.error) {
          throw new Error(data.error);
        }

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
      const data: { message: ChatMessageRecord } = await clientAuthedFetchJson(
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

  function handleResetGuestChat() {
    try {
      localStorage.removeItem("guest_chat_messages");
      localStorage.removeItem("guest_assessment_answers");
      localStorage.removeItem("guest_assessment_completed");
      router.push("/eiva-session");
    } catch (e) {
      console.error(e);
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

  const GUEST_MESSAGE_LIMIT = 3;
  const guestUserMessageCount = useMemo(
    () => messages.filter((m) => m.sender_role === "healie").length,
    [messages]
  );
  const limitReached = guestMode && guestUserMessageCount >= GUEST_MESSAGE_LIMIT;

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
          <aside className={styles.rail}>
            <div>
              <p className={styles.eyebrow}>EIVA</p>
              <section
                className={`${styles.moodMeterCard} ${styles.moodMeterSteady}`}
              >
                <div className={styles.moodMeterFaceWrap} aria-hidden="true">
                  <EivaMascot tone="steady" size="lg" />
                </div>
                <div className={styles.moodMeterContent}>
                  <div className={styles.moodMeterHeader}>
                    <span className={styles.moodMeterTitle}>Mood Meter</span>
                    <span className={styles.moodMeterScore}>--</span>
                  </div>
                  <div className={styles.moodMeterTrack} aria-hidden="true">
                    <div
                      className={styles.moodMeterFill}
                      style={{ width: "52%" }}
                    />
                  </div>
                  <p className={styles.moodMeterLabel}>
                    Preparing support view
                  </p>
                </div>
              </section>
            </div>

            <div className={styles.metaStack}>
              <div className={`${styles.statusCard} ${styles.statusNeutral}`}>
                <h2 className={styles.statusTitle}>Support is here</h2>
                <p className={styles.statusText}>
                  Preparing your conversation with EIVA.
                </p>
              </div>
            </div>
          </aside>

          <section className={styles.chatCard}>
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
        <aside className={styles.rail}>
          <div>
            <p className={styles.eyebrow}>EIVA</p>
            <section
              className={`${styles.moodMeterCard} ${getMoodToneClass(moodMeter.tone)}`}
              aria-label={`Mood meter score ${moodMeter.score} out of 100`}
            >
              <div className={styles.moodMeterFaceWrap} aria-hidden="true">
                <EivaMascot tone={moodMeter.tone} size="lg" />
              </div>

              <div className={styles.moodMeterContent}>
                <div className={styles.moodMeterHeader}>
                  <span className={styles.moodMeterTitle}>Mood Meter</span>
                  <span className={styles.moodMeterScore}>
                    {moodMeter.score}
                  </span>
                </div>
                <div className={styles.moodMeterTrack} aria-hidden="true">
                  <div
                    className={styles.moodMeterFill}
                    style={{ width: `${moodMeter.score}%` }}
                  />
                </div>
                <p className={styles.moodMeterLabel}>{moodMeter.label}</p>
              </div>
            </section>
          </div>

          <div className={styles.metaStack}>
            {guestMode ? (
              <div className={`${styles.statusCard} ${styles.statusNeutral}`}>
                <h2 className={styles.statusTitle}>Guest Preview</h2>
                <p className={styles.statusText}>
                  You are previewing EIVA. Log in or sign up to save this session and unlock unlimited chat.
                </p>
                <div className={styles.statusActions}>
                  <button onClick={handleGuestLogin} className={styles.limitLoginButton} style={{ width: "100%" }}>
                    Sign Up / Log In
                  </button>
                </div>
              </div>
            ) : (
              <div className={`${styles.statusCard} ${statusCopy.toneClass}`}>
                <h2 className={styles.statusTitle}>{statusCopy.title}</h2>
                <p className={styles.statusText}>{statusCopy.body}</p>
                {shouldShowHealerBookingCta ? (
                  <div className={styles.statusActions}>
                    <Link className={styles.healerCta} href={healerBookingHref}>
                      <span className={styles.healerCtaCopy}>
                        <span className={styles.healerCtaTitle}>
                          Book a healer
                        </span>
                        <span className={styles.healerCtaCount}>
                          {healerCountText}
                        </span>
                      </span>
                      <span className={styles.healerCtaAvatar} aria-hidden="true">
                        <ProfilePhoto
                          src={healerSummary?.preview_healer?.photo_url ?? null}
                          alt={
                            healerSummary?.preview_healer?.name ??
                            "Healer profile photo"
                          }
                          size="sm"
                        />
                      </span>
                    </Link>
                    <Link className={styles.statusLinkSecondary} href="/healie">
                      Back to portal
                    </Link>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </aside>

        <section className={styles.chatCard}>
          <header className={styles.chatHeader}>
            <div>
              <h2 className={styles.chatTitle}>
                {chatSession?.title ?? "EIVA support chat"}
              </h2>
              <p className={styles.chatSubtext}>
                Supportive guidance, gentle reflection, and escalation when
                extra help feels important.
              </p>
            </div>

            {guestMode ? (
              <span className={styles.guestCounterBadge}>
                {limitReached
                  ? "Preview Limit Reached"
                  : `Preview: ${GUEST_MESSAGE_LIMIT - guestUserMessageCount} of ${GUEST_MESSAGE_LIMIT} free messages remaining`}
              </span>
            ) : latestAssistantMessage?.content_json?.severity ? (
              <span className={styles.pill}>
                Severity: {latestAssistantMessage.content_json.severity}
              </span>
            ) : null}
          </header>

          <div className={styles.messages} ref={messagesContainerRef}>
            {loading ? (
              <div className={styles.emptyState}>
                <p>Preparing EIVA...</p>
              </div>
            ) : null}

            {!loading && error ? (
              <div className={styles.emptyState}>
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
              ? messages.map((message) => (
                  <div
                    key={message.id}
                    ref={
                      message.sender_role === "assistant"
                        ? (element) =>
                            registerAssistantMessageRef(message.id, element)
                        : undefined
                    }
                    className={
                      message.sender_role === "assistant"
                        ? styles.messageRowAssistant
                        : styles.messageRowHealie
                    }
                  >
                    <div className={styles.messageAvatarWrap}>
                      {message.sender_role === "assistant" ? (
                        <EivaMascot
                          tone={moodMeter.tone}
                          size="sm"
                          className={styles.eivaAvatar}
                        />
                      ) : (
                        <ProfilePhoto
                          src={healieProfile?.photo_url ?? null}
                          alt={
                            healieProfile?.full_name
                              ? `${healieProfile.full_name} profile photo`
                              : "Your profile photo"
                          }
                          size="sm"
                          className={styles.messageAvatarPhoto}
                        />
                      )}
                    </div>
                    <div
                      className={
                        message.sender_role === "assistant"
                          ? styles.messageStackAssistant
                          : styles.messageStackHealie
                      }
                    >
                      <div
                        className={
                          message.sender_role === "assistant"
                            ? styles.messageBubbleAssistant
                            : styles.messageBubbleHealie
                        }
                      >
                        <span
                          className={
                            message.sender_role === "assistant"
                              ? styles.messageMeta
                              : `${styles.messageMeta} ${styles.messageMetaHealie}`
                          }
                        >
                          {message.sender_role === "assistant" ? "EIVA" : "You"}
                        </span>
                        {message.sender_role === "assistant"
                          ? renderAssistantMessageContent(message.content)
                          : message.content}
                      </div>
                      <div
                        className={
                          message.sender_role === "assistant"
                            ? styles.messageMetaRow
                            : `${styles.messageMetaRow} ${styles.messageMetaRowHealie}`
                        }
                      >
                        <span
                          className={
                            message.sender_role === "assistant"
                              ? styles.messageTime
                              : `${styles.messageTime} ${styles.messageTimeHealie}`
                          }
                        >
                          {formatMessageTimestamp(message.created_at)}
                        </span>
                        {message.sender_role === "assistant" ? (
                          <div className={styles.messageActions}>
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
                              aria-label="Read message aloud"
                              title="Read aloud"
                            >
                              <Volume2 size={15} />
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
                              aria-label="Copy message"
                              title="Copy"
                            >
                              {copiedMessageId === message.id ? (
                                <Check size={15} />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                            <button
                              className={`${styles.messageActionButton} ${
                                feedbackByMessageId[message.id]?.type === "up"
                                  ? styles.messageActionButtonPositive
                                  : ""
                              }`}
                              type="button"
                              onClick={() =>
                                openFeedbackModal(message.id, "up")
                              }
                              aria-label="Helpful response"
                              title="Helpful"
                            >
                              <ThumbsUp size={15} />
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
                              aria-label="Unhelpful response"
                              title="Not helpful"
                            >
                              <ThumbsDown size={15} />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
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
                  >
                    <span className={styles.messageMeta}>EIVA</span>
                    <span className={styles.thinkingText}>
                      EIVA is thinking
                      <span className={styles.thinkingDots}>
                        <span />
                        <span />
                        <span />
                      </span>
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
                  <h3 className={styles.limitTitle}>Save your conversation with EIVA</h3>
                  <p className={styles.limitBody}>
                    You&apos;ve used all {GUEST_MESSAGE_LIMIT} preview messages. Sign up or log in now to save your conversation history and keep chatting with EIVA.
                  </p>
                  <div className={styles.limitActions}>
                    <button onClick={handleGuestLogin} className={styles.limitLoginButton}>
                      Log In / Sign Up to Continue
                    </button>
                    <button onClick={handleResetGuestChat} className={styles.limitResetButton}>
                      Reset and start over
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className={styles.inputWrap}>
                <textarea
                  className={styles.textArea}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Share what has been feeling heavy, confusing, or hard to carry lately."
                  disabled={
                    loading ||
                    authLoading ||
                    Boolean(error) ||
                    sending ||
                    !chatSession
                  }
                />

                <div className={styles.actions}>
                  <p className={styles.helperText}>
                    EIVA is only here to support, not diagnose. If the
                    conversation sounds high concern, she will encourage
                    professional care.
                  </p>

                  <div className={styles.buttonRow}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => router.push("/eiva-session")}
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
                          EIVA is thinking
                        </span>
                      ) : (
                        "Send message"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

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
