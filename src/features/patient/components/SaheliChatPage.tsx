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

import styles from "@/src/features/patient/components/SaheliChatPage.module.css";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";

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
  sender_role: "assistant" | "patient";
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

type MessageBlock =
  | { type: "paragraph"; content: string }
  | { type: "ordered-list"; items: string[] }
  | { type: "unordered-list"; items: string[] };

type MoodTone = "critical" | "low" | "steady" | "good" | "bright";

type MoodMeterState = {
  score: number;
  tone: MoodTone;
  label: string;
  expression: "down" | "uneasy" | "flat" | "soft-smile" | "smile";
};

type DoctorSupportSummary = {
  available_count: number;
  preview_doctor: {
    name: string;
    photo_url: string | null;
  } | null;
};

type PatientProfileSummary = {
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
    message?.content_json?.recommend_doctor ||
    message?.escalation_recommended
  ) {
    return {
      title: "Saheli recommendation",
      body: "It may help to speak with a SheHealy doctor or a licensed mental health professional soon. You do not have to carry this alone.",
      toneClass: styles.statusDoctor,
    };
  }

  if (message?.content_json?.recommend_self_help) {
    return {
      title: "Small support steps can help",
      body: "Saheli can stay with you here through grounding, reflection, and gentle next steps while you keep checking in with yourself.",
      toneClass: styles.statusSelfHelp,
    };
  }

  return {
    title: "Support is here",
    body: "Saheli will keep this space calm, supportive, and practical as the conversation unfolds.",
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
  const recentPatientText = params.messages
    .filter((message) => message.sender_role === "patient")
    .slice(-4)
    .map((message) => message.content.toLowerCase())
    .join(" ");
  const summaryText = params.chatSession?.context_summary?.toLowerCase() ?? "";
  const combinedText = `${summaryText} ${recentPatientText}`.trim();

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

  if (latestAssistantMessage?.content_json?.recommend_doctor) {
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
      expression: "down",
    };
  }

  if (clampedScore <= 42) {
    return {
      score: clampedScore,
      tone: "low",
      label: "Feeling low",
      expression: "uneasy",
    };
  }

  if (clampedScore <= 60) {
    return {
      score: clampedScore,
      tone: "steady",
      label: "Holding steady",
      expression: "flat",
    };
  }

  if (clampedScore <= 78) {
    return {
      score: clampedScore,
      tone: "good",
      label: "Feeling better",
      expression: "soft-smile",
    };
  }

  return {
    score: clampedScore,
    tone: "bright",
    label: "Feeling brighter",
    expression: "smile",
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

function getMoodFaceClass(expression: MoodMeterState["expression"]): string {
  switch (expression) {
    case "down":
      return styles.moodFaceDown;
    case "uneasy":
      return styles.moodFaceUneasy;
    case "flat":
      return styles.moodFaceFlat;
    case "soft-smile":
      return styles.moodFaceSoftSmile;
    case "smile":
      return styles.moodFaceSmile;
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

export default function SaheliChatPage() {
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
  const [doctorSummary, setDoctorSummary] =
    useState<DoctorSupportSummary | null>(null);
  const [patientProfile, setPatientProfile] =
    useState<PatientProfileSummary | null>(null);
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
            defaultErrorMessage: "Failed to prepare Saheli chat.",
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
    let active = true;

    async function loadDoctorSummary() {
      try {
        const data: {
          authenticated: true;
          available_count: number;
          preview_doctor: {
            name: string;
            photo_url: string | null;
          } | null;
        } = await clientAuthedFetchJson("/api/patient/doctors/summary", {
          onMissingSession: () => {
            router.replace("/auth?next=/chat");
          },
          defaultErrorMessage: "Failed to load doctor support options.",
        });

        if (!active) {
          return;
        }

        setDoctorSummary({
          available_count: data.available_count,
          preview_doctor: data.preview_doctor,
        });
      } catch {
        if (active) {
          setDoctorSummary(null);
        }
      }
    }

    void loadDoctorSummary();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    let active = true;

    async function loadPatientProfile() {
      try {
        const data: {
          authenticated: true;
          user?: {
            full_name: string | null;
          };
          profile?: {
            photo_url: string | null;
          } | null;
        } = await clientAuthedFetchJson("/api/patient/me", {
          onMissingSession: () => {
            router.replace("/auth?next=/chat");
          },
          defaultErrorMessage: "Failed to load your profile.",
        });

        if (!active) {
          return;
        }

        setPatientProfile({
          full_name: data.user?.full_name ?? null,
          photo_url: data.profile?.photo_url ?? null,
        });
      } catch {
        if (active) {
          setPatientProfile(null);
        }
      }
    }

    void loadPatientProfile();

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

  async function handleSendMessage() {
    if (!chatSession || !draft.trim() || sending) {
      return;
    }

    const pendingMessage: ChatMessageRecord = {
      id: `local-${Date.now()}`,
      sender_role: "patient",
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
          defaultErrorMessage: "Failed to send message to Saheli.",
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
  const shouldShowDoctorBookingCta = Boolean(
    latestAssistantMessage?.content_json?.recommend_doctor ||
    latestAssistantMessage?.escalation_recommended,
  );
  const doctorBookingHref = chatSession?.id
    ? `/patient/doctors?source=saheli-chat&chat_session_id=${encodeURIComponent(chatSession.id)}`
    : "/patient/doctors?source=saheli-chat";
  const availableDoctorCount = doctorSummary?.available_count ?? 0;
  const doctorCountText =
    doctorSummary === null
      ? "Checking availability"
      : `${availableDoctorCount} doctor${availableDoctorCount === 1 ? "" : "s"} available`;

  if (!hasMounted) {
    return (
      <main className={styles.shell}>
        <div className={styles.layout}>
          <aside className={styles.rail}>
            <div>
              <p className={styles.eyebrow}>Saheli</p>
              <section
                className={`${styles.moodMeterCard} ${styles.moodMeterSteady}`}
              >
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
                  Preparing your conversation with Saheli.
                </p>
              </div>
            </div>
          </aside>

          <section className={styles.chatCard}>
            <div className={styles.emptyState}>
              <p>Preparing Saheli...</p>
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
            <p className={styles.eyebrow}>Saheli</p>
            <section
              className={`${styles.moodMeterCard} ${getMoodToneClass(moodMeter.tone)}`}
              aria-label={`Mood meter score ${moodMeter.score} out of 100`}
            >
              <div className={styles.moodMeterFaceWrap} aria-hidden="true">
                <div
                  className={`${styles.moodFace} ${getMoodFaceClass(moodMeter.expression)}`}
                >
                  <span className={styles.moodFaceEyes}>
                    <span />
                    <span />
                  </span>
                  <span className={styles.moodFaceMouth} />
                </div>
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
            <div className={`${styles.statusCard} ${statusCopy.toneClass}`}>
              <h2 className={styles.statusTitle}>{statusCopy.title}</h2>
              <p className={styles.statusText}>{statusCopy.body}</p>
              {shouldShowDoctorBookingCta ? (
                <div className={styles.statusActions}>
                  <Link className={styles.doctorCta} href={doctorBookingHref}>
                    <span className={styles.doctorCtaCopy}>
                      <span className={styles.doctorCtaTitle}>
                        Book a doctor
                      </span>
                      <span className={styles.doctorCtaCount}>
                        {doctorCountText}
                      </span>
                    </span>
                    <span className={styles.doctorCtaAvatar} aria-hidden="true">
                      <ProfilePhoto
                        src={doctorSummary?.preview_doctor?.photo_url ?? null}
                        alt={
                          doctorSummary?.preview_doctor?.name ??
                          "Doctor profile photo"
                        }
                        size="sm"
                      />
                    </span>
                  </Link>
                  <Link className={styles.statusLinkSecondary} href="/patient">
                    Back to portal
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        <section className={styles.chatCard}>
          <header className={styles.chatHeader}>
            <div>
              <h2 className={styles.chatTitle}>
                {chatSession?.title ?? "Saheli support chat"}
              </h2>
              <p className={styles.chatSubtext}>
                Supportive guidance, gentle reflection, and escalation when
                extra help feels important.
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
                        : styles.messageRowPatient
                    }
                  >
                    <div className={styles.messageAvatarWrap}>
                      {message.sender_role === "assistant" ? (
                        <span
                          className={styles.saheliAvatar}
                          aria-hidden="true"
                        >
                          S
                        </span>
                      ) : (
                        <ProfilePhoto
                          src={patientProfile?.photo_url ?? null}
                          alt={
                            patientProfile?.full_name
                              ? `${patientProfile.full_name} profile photo`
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
                          : styles.messageStackPatient
                      }
                    >
                      <div
                        className={
                          message.sender_role === "assistant"
                            ? styles.messageBubbleAssistant
                            : styles.messageBubblePatient
                        }
                      >
                        <span
                          className={
                            message.sender_role === "assistant"
                              ? styles.messageMeta
                              : `${styles.messageMeta} ${styles.messageMetaPatient}`
                          }
                        >
                          {message.sender_role === "assistant"
                            ? "Saheli"
                            : "You"}
                        </span>
                        {message.sender_role === "assistant"
                          ? renderAssistantMessageContent(message.content)
                          : message.content}
                      </div>
                      <div
                        className={
                          message.sender_role === "assistant"
                            ? styles.messageMetaRow
                            : `${styles.messageMetaRow} ${styles.messageMetaRowPatient}`
                        }
                      >
                        <span
                          className={
                            message.sender_role === "assistant"
                              ? styles.messageTime
                              : `${styles.messageTime} ${styles.messageTimePatient}`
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
                  <span className={styles.saheliAvatar} aria-hidden="true">
                    S
                  </span>
                </div>
                <div className={styles.messageStackAssistant}>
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
                  loading ||
                  authLoading ||
                  Boolean(error) ||
                  sending ||
                  !chatSession
                }
              />

              <div className={styles.actions}>
                <p className={styles.helperText}>
                  Saheli is only here to support, not diagnose. If the
                  conversation sounds high concern, she will encourage
                  professional care.
                </p>

                <div className={styles.buttonRow}>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={() => router.push("/saheli-session")}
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
                      "Send message"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {feedbackModal ? (
        <div className={styles.feedbackModalBackdrop} role="presentation">
          <div
            className={styles.feedbackModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="saheli-feedback-title"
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

            <h2 id="saheli-feedback-title" className={styles.feedbackTitle}>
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
