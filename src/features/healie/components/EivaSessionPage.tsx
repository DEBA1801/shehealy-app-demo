"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Clock3,
  LockKeyhole,
  Sparkles,
} from "lucide-react";

import {
  EIVA_PROGRESS_BRANCHING_STEP,
  EIVA_PROGRESS_HIGHER_TOTAL,
  EIVA_PROGRESS_LOWER_TOTAL,
  EIVA_PROGRESS_MAX_STEPS,
  getEivaSessionStepForQuestion,
  mentalFlow,
  parseMentalFlowMultiSelectAnswer,
  shouldUseHigherNeedBranch,
  type MentalFlowQuestion,
} from "@/src/features/healie/lib/mentalFlow";
import {
  hasInitialEivaSessionData,
  type InitialEivaSessionData,
} from "@/src/features/healie/lib/healiePortalInitialState";
import { getEivaSessionQuestionState } from "@/src/features/healie/lib/eivaSessionQuestionState";
import styles from "@/src/features/healie/components/EivaSessionPage.module.css";
import { clientAuthedFetchJson } from "@/src/shared/lib/clientSession";
import { homepageEase } from "@/src/features/public/homepage/motion";

type FlowNextResponse =
  | { done: true }
  | { done: false; question: MentalFlowQuestion }
  | { error: string };

type EivaSessionPageProps = {
  initialAuthReady?: boolean;
  initialSessionDetail?: InitialEivaSessionData | null;
  guestMode?: boolean;
};

type AnsweredEntry = {
  /** Question id, e.g. "q1". */
  id: string;
  /** Question text shown to the user. */
  question: string;
  /** Raw answer value submitted (string, possibly number-stringified). */
  answer: string;
  /** Human-readable answer label, when available (MCQ option label, scale value as-is, or the text). */
  displayAnswer: string;
  /** Question type — used to style the entry and choose how to render the answer. */
  type: MentalFlowQuestion["type"];
};

function resolveAnswerLabel(
  question: MentalFlowQuestion,
  rawAnswer: string,
): string {
  if (question.type === "multi_select" && question.options) {
    const selectedValues = parseMentalFlowMultiSelectAnswer(rawAnswer) ?? [];
    const selectedLabels = selectedValues
      .map(
        (value) =>
          question.options?.find((option) => option.value === value)?.label ?? value,
      )
      .filter(Boolean);

    return selectedLabels.join(" • ");
  }

  if (question.type === "mcq" && question.options) {
    const match = question.options.find((option) => option.value === rawAnswer);
    return match ? match.label : rawAnswer;
  }

  if (question.type === "scale") {
    return rawAnswer;
  }

  return rawAnswer.trim();
}

function formatErrorMessage(message: string): string {
  if (message.includes("Please sign in to continue.")) {
    return "Please sign in with your Healie account before starting an Eiva session.";
  }

  if (message.includes("Complete Healie onboarding")) {
    return "Finish Healie onboarding first so your Eiva session can be tied to your profile.";
  }

  return message;
}

function EivaMascotCard() {
  const prefersReducedMotion = useReducedMotion();
  const floatAnimation = prefersReducedMotion
    ? undefined
    : { y: [0, -8, 0] };
  const floatTransition = prefersReducedMotion
    ? undefined
    : { duration: 6, repeat: Infinity, ease: "easeInOut" as const };

  return (
    <div className={styles.mascot} aria-hidden="true">
      <span className={styles.mascotHalo} />
      <motion.span
        style={{ display: "inline-block" }}
        animate={floatAnimation}
        transition={floatTransition}
      >
        <Image
          src="/images/eiva/eiva.png"
          alt=""
          width={78}
          height={78}
          className={styles.mascotImage}
          priority
        />
      </motion.span>
    </div>
  );
}

function ProgressStrip({
  current,
  total,
  showUpTo = false,
}: {
  current: number;
  total: number;
  showUpTo?: boolean;
}) {
  const safeTotal = Math.max(total, 1);
  const safeCurrent = Math.min(Math.max(current, 1), safeTotal);
  const ratio = safeCurrent / safeTotal;

  return (
    <section
      className={styles.progress}
      role="progressbar"
      aria-valuenow={safeCurrent}
      aria-valuemin={1}
      aria-valuemax={safeTotal}
      aria-label={
        showUpTo
          ? `Assessment progress: step ${safeCurrent}`
          : `Assessment progress: step ${safeCurrent} of ${safeTotal}`
      }
    >
      <div className={styles.progressHeader}>
        <span className={styles.progressLabel}>
          {showUpTo
            ? `Step ${safeCurrent}`
            : `Step ${safeCurrent} of ${safeTotal}`}
          <span className={styles.progressLabelHint}>Gentle pace, no rush</span>
        </span>
        <span className={styles.progressPercent}>
          {Math.round(ratio * 100)}% complete
        </span>
      </div>
      <div className={styles.progressTrack}>
        <motion.span
          className={styles.progressFill}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: 0.6, ease: homepageEase }}
          style={{ transformOrigin: "left center" }}
        />
      </div>
    </section>
  );
}

function SkeletonCard() {
  const prefersReducedMotion = useReducedMotion();
  const pulseAnimation = prefersReducedMotion
    ? undefined
    : { opacity: [0.55, 0.95, 0.55] };
  const pulseTransition = prefersReducedMotion
    ? undefined
    : { duration: 1.6, repeat: Infinity, ease: "easeInOut" as const };
  const backgroundX = prefersReducedMotion
    ? undefined
    : { backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] };
  const backgroundTransition = prefersReducedMotion
    ? undefined
    : { duration: 2.2, repeat: Infinity, ease: "linear" as const };

  return (
    <section
      className={styles.skeleton}
      role="status"
      aria-live="polite"
      aria-label="Loading your next question"
    >
      <motion.span
        className={styles.skeletonCaption}
        animate={pulseAnimation}
        transition={pulseTransition}
      >
        <span className={styles.skeletonCaptionDot} aria-hidden="true" />
        Preparing your next question
      </motion.span>
      <motion.span
        className={`${styles.skeletonLine} ${styles.skeletonTitle}`}
        animate={backgroundX}
        transition={backgroundTransition}
      />
      <motion.span
        className={`${styles.skeletonLine} ${styles.skeletonBody}`}
        animate={backgroundX}
        transition={backgroundTransition}
      />
      <motion.span
        className={`${styles.skeletonLine} ${styles.skeletonBodyShort}`}
        animate={backgroundX}
        transition={backgroundTransition}
      />
      <div className={styles.skeletonPills}>
        {[0, 1, 2, 3].map((index) => (
          <motion.span
            key={index}
            className={styles.skeletonPill}
            animate={backgroundX}
            transition={backgroundTransition}
          />
        ))}
      </div>
    </section>
  );
}

function AnswerEntryRow({
  entry,
  isLatest,
  indexLabel,
}: {
  entry: AnsweredEntry;
  isLatest: boolean;
  indexLabel: string;
}) {
  const isText = entry.type === "text";
  return (
    <li
      className={`${styles.answerEntry} ${isLatest ? styles.answerEntryLatest : ""}`}
    >
      <div className={styles.answerTop}>
        <span className={styles.answerIndex}>{indexLabel}</span>
        <span className={styles.answerType}>
          {entry.type === "mcq"
            ? "Choice"
            : entry.type === "multi_select"
              ? "Selections"
              : entry.type === "scale"
                ? "Scale"
                : "Note"}
        </span>
      </div>
      <p className={styles.answerQuestion}>{entry.question}</p>
      <p
        className={`${styles.answerValue} ${isText ? styles.answerValueMultiline : ""}`}
      >
        {entry.displayAnswer}
      </p>
    </li>
  );
}

export default function EivaSessionPage({
  initialAuthReady = false,
  initialSessionDetail = null,
  guestMode = false,
}: EivaSessionPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const hasInitialSession = hasInitialEivaSessionData(initialSessionDetail);
  const [sessionId, setSessionId] = useState<string | null>(
    hasInitialSession ? initialSessionDetail.session.id : null,
  );
  const [currentQuestion, setCurrentQuestion] =
    useState<MentalFlowQuestion | null>(
      hasInitialSession ? initialSessionDetail.question : null,
    );
  const [textAnswer, setTextAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(
    !initialAuthReady && !hasInitialSession,
  );
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(
    hasInitialSession ? initialSessionDetail.done : false,
  );
  const [stepIndex, setStepIndex] = useState(1);
  const [progressTotal, setProgressTotal] = useState(EIVA_PROGRESS_MAX_STEPS);
  const [progressShowUpTo, setProgressShowUpTo] = useState(true);
  const [answeredEntries, setAnsweredEntries] = useState<AnsweredEntry[]>([]);
  const [handoffStarted, setHandoffStarted] = useState(false);
  const [multiSelectAnswer, setMultiSelectAnswer] = useState<string[]>([]);
  const requestedSessionId = searchParams.get("session_id");

  const showProgress = Boolean(sessionId) && Boolean(currentQuestion) && !done;
  const showSidebar = Boolean(sessionId);
  const hasActiveSession = Boolean(sessionId) && !done;
  const questionState = getEivaSessionQuestionState({
    loading,
    sessionId,
    currentQuestionId: currentQuestion?.id ?? null,
    done,
  });

  const scaleOptions = useMemo(() => {
    if (!currentQuestion?.scale) {
      return [];
    }

    return Array.from(
      { length: currentQuestion.scale.max - currentQuestion.scale.min + 1 },
      (_, index) => currentQuestion.scale!.min + index,
    );
  }, [currentQuestion]);

  useEffect(() => {
    setMultiSelectAnswer([]);
  }, [currentQuestion?.id]);

  const heroEntrance = prefersReducedMotion
    ? { initial: false, animate: { opacity: 1, y: 0 } }
    : {
        initial: { opacity: 0, y: 24 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.7, ease: homepageEase },
      };

  const questionEntrance = prefersReducedMotion
    ? { initial: false, animate: { opacity: 1, y: 0 } }
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.55, ease: homepageEase },
      };

  const blobLeftAnimation = prefersReducedMotion
    ? undefined
    : { y: [0, -18, 0], x: [0, 10, 0] };
  const blobRightAnimation = prefersReducedMotion
    ? undefined
    : { y: [0, 20, 0], x: [0, -12, 0] };
  const blobBottomAnimation = prefersReducedMotion
    ? undefined
    : { scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] };
  const blobTransition = (duration: number) =>
    prefersReducedMotion
      ? undefined
      : { duration, repeat: Infinity, ease: "easeInOut" as const };

  useEffect(() => {
    if (guestMode) {
      setAuthLoading(false);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;

    async function ensureHealieAccess() {
      const nextPath = requestedSessionId
        ? `/eiva-session?session_id=${requestedSessionId}`
        : "/eiva-session";

      try {
        if (
          hasInitialEivaSessionData(initialSessionDetail) &&
          requestedSessionId === initialSessionDetail.session.id
        ) {
          setSessionId(initialSessionDetail.session.id);
          setDone(initialSessionDetail.done);
          setCurrentQuestion(initialSessionDetail.question);
          setTextAnswer("");
          setHandoffStarted(false);
          setError(null);
          setAuthLoading(false);
          setLoading(false);
          setStepIndex(
            initialSessionDetail.question
              ? getEivaSessionStepForQuestion(initialSessionDetail.question.id) ?? 1
              : 1,
          );
          setProgressTotal(
            initialSessionDetail.question?.id === "q10"
              ? EIVA_PROGRESS_LOWER_TOTAL
              : initialSessionDetail.question?.id === "q6a" ||
                  initialSessionDetail.question?.id === "q9"
                ? EIVA_PROGRESS_HIGHER_TOTAL
                : EIVA_PROGRESS_MAX_STEPS,
          );
          setProgressShowUpTo(
            (getEivaSessionStepForQuestion(
              initialSessionDetail.question?.id ?? "",
            ) ?? 1) <= EIVA_PROGRESS_BRANCHING_STEP,
          );
          setAnsweredEntries([]);
          return;
        }

        if (initialAuthReady && !requestedSessionId) {
          setAuthLoading(false);
          setLoading(false);
          setError(null);
          return;
        }

        if (requestedSessionId) {
          setLoading(true);
          setError(null);

          const detailData: {
            session: {
              id: string;
              status: string;
              started_at: string | null;
              last_activity_at: string | null;
              completed_at: string | null;
            };
            done: boolean;
            question: MentalFlowQuestion | null;
          } = await clientAuthedFetchJson(
            `/api/session/detail?session_id=${encodeURIComponent(requestedSessionId)}`,
            {
              onMissingSession: () => {
                router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
              },
              defaultErrorMessage:
                "Failed to load your existing assessment session.",
            },
          );

          if (!active) {
            return;
          }

          setSessionId(detailData.session.id);
          setDone(detailData.done);
          setCurrentQuestion(detailData.question);
          setTextAnswer("");
          setHandoffStarted(false);
          setStepIndex(
            detailData.question
              ? getEivaSessionStepForQuestion(detailData.question.id) ?? 1
              : 1,
          );
          setProgressTotal(
            detailData.question?.id === "q10"
              ? EIVA_PROGRESS_LOWER_TOTAL
              : detailData.question?.id === "q6a" || detailData.question?.id === "q9"
                ? EIVA_PROGRESS_HIGHER_TOTAL
                : EIVA_PROGRESS_MAX_STEPS,
          );
          setProgressShowUpTo(
            (getEivaSessionStepForQuestion(detailData.question?.id ?? "") ?? 1) <=
              EIVA_PROGRESS_BRANCHING_STEP,
          );
          setAnsweredEntries([]);
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while preparing your session.";

        if (
          message.includes("Please sign in") ||
          message.includes("session expired") ||
          message.includes("JWT")
        ) {
          router.replace(`/auth?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        setError(formatErrorMessage(message));
      } finally {
        if (active) {
          setAuthLoading(false);
          setLoading(false);
        }
      }
    }

    void ensureHealieAccess();

    return () => {
      active = false;
    };
  }, [initialAuthReady, initialSessionDetail, requestedSessionId, router]);

  useEffect(() => {
    if (!done || !sessionId || handoffStarted) {
      return;
    }

    setHandoffStarted(true);
    router.push(`/chat?assessment_session_id=${sessionId}`);
  }, [done, handoffStarted, router, sessionId]);

  async function fetchNextQuestion(payload: {
    session_id: string;
    current_question_id?: string;
    answer?: string;
  }) {
    const data: Exclude<FlowNextResponse, { error: string }> =
      await clientAuthedFetchJson("/api/flow/next", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        onMissingSession: () => {
          router.replace("/auth?next=%2Feiva-session");
        },
        defaultErrorMessage: "Failed to move to the next question.",
        body: JSON.stringify(payload),
      });

    if (data.done) {
      setDone(true);
      setCurrentQuestion(null);
      setTextAnswer("");
      setProgressShowUpTo(false);
      return;
    }

    setCurrentQuestion(data.question);
    setDone(false);
    setTextAnswer("");
    setStepIndex(getEivaSessionStepForQuestion(data.question.id) ?? stepIndex);
    setProgressShowUpTo(
      (getEivaSessionStepForQuestion(data.question.id) ?? 1) <=
        EIVA_PROGRESS_BRANCHING_STEP,
    );
    setProgressTotal(
      data.question.id === "q10"
        ? EIVA_PROGRESS_LOWER_TOTAL
        : data.question.id === "q6a" || data.question.id === "q9"
          ? EIVA_PROGRESS_HIGHER_TOTAL
          : EIVA_PROGRESS_MAX_STEPS,
    );
  }

  async function handleStartSession() {
    setLoading(true);
    setError(null);
    setDone(false);
    setCurrentQuestion(null);
    setTextAnswer("");
    setHandoffStarted(false);
    setStepIndex(1);
    setProgressTotal(EIVA_PROGRESS_MAX_STEPS);
    setProgressShowUpTo(true);
    setAnsweredEntries([]);
    setMultiSelectAnswer([]);

    if (guestMode) {
      setSessionId("guest-session");
      const firstQuestion = mentalFlow.questions[mentalFlow.start];
      setCurrentQuestion(firstQuestion);
      setDone(false);
      setTextAnswer("");
      setLoading(false);
      try {
        localStorage.removeItem("guest_assessment_answers");
        localStorage.removeItem("guest_assessment_completed");
      } catch (e) {
        console.error(e);
      }
      return;
    }

    try {
      const data: { session_id: string; question: MentalFlowQuestion } =
        await clientAuthedFetchJson("/api/session/start", {
          method: "POST",
          onMissingSession: () => {
            router.replace("/auth?next=%2Feiva-session");
          },
          defaultErrorMessage: "Failed to start session.",
        });

      setSessionId(data.session_id);
      setCurrentQuestion(data.question);
      setDone(false);
      setTextAnswer("");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? formatErrorMessage(caughtError.message)
          : "Something went wrong while starting the session.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAnswerSubmit(answerValue: string) {
    if (!sessionId || !currentQuestion) {
      return;
    }

    const submittedQuestion = currentQuestion;
    const submittedRaw = answerValue;

    setLoading(true);
    setError(null);
    setCurrentQuestion(null);

    if (guestMode) {
      try {
        const stored = localStorage.getItem("guest_assessment_answers");
        const answers: Record<string, string> = stored ? JSON.parse(stored) : {};
        answers[submittedQuestion.id] = submittedRaw;
        localStorage.setItem("guest_assessment_answers", JSON.stringify(answers));

        let nextQuestionId: string | null = null;
        if (submittedQuestion.id !== "q4") {
          if (submittedQuestion.type === "multi_select") {
            nextQuestionId = submittedQuestion.next ?? null;
          } else if (submittedQuestion.type === "mcq") {
            const selectedOption = submittedQuestion.options?.find(
              (option) => option.value === submittedRaw
            );
            nextQuestionId = selectedOption?.next ?? submittedQuestion.next ?? null;
          } else {
            nextQuestionId = submittedQuestion.next ?? null;
          }
        } else {
          const selectedFeelings = parseMentalFlowMultiSelectAnswer(answers.q1 ?? "") ?? [];
          const impactLevel = Number(answers.q3);
          const safeImpactLevel = Number.isNaN(impactLevel) ? null : impactLevel;
          nextQuestionId = shouldUseHigherNeedBranch({
            selectedFeelings,
            impactLevel: safeImpactLevel,
            supportStateValue: submittedRaw,
          })
            ? "q6a"
            : "q10";
        }

        const displayAnswer = resolveAnswerLabel(submittedQuestion, submittedRaw);
        setAnsweredEntries((prev) => [
          {
            id: submittedQuestion.id,
            question: submittedQuestion.text,
            answer: submittedRaw,
            displayAnswer,
            type: submittedQuestion.type,
          },
          ...prev,
        ]);

        if (!nextQuestionId) {
          setDone(true);
          setCurrentQuestion(null);
          setTextAnswer("");
          setProgressShowUpTo(false);
          localStorage.setItem("guest_assessment_completed", "true");
        } else {
          const nextQuestion = mentalFlow.questions[nextQuestionId];
          setCurrentQuestion(nextQuestion);
          setDone(false);
          setTextAnswer("");
          
          const nextStepIndex = getEivaSessionStepForQuestion(nextQuestion.id) ?? stepIndex;
          setStepIndex(nextStepIndex);
          setProgressShowUpTo(nextStepIndex <= EIVA_PROGRESS_BRANCHING_STEP);
          setProgressTotal(
            nextQuestion.id === "q10"
              ? EIVA_PROGRESS_LOWER_TOTAL
              : nextQuestion.id === "q6a" || nextQuestion.id === "q9"
                ? EIVA_PROGRESS_HIGHER_TOTAL
                : EIVA_PROGRESS_MAX_STEPS
          );
        }

        if (submittedQuestion.id === "q10") {
          setStepIndex(EIVA_PROGRESS_LOWER_TOTAL);
          setProgressTotal(EIVA_PROGRESS_LOWER_TOTAL);
          setProgressShowUpTo(false);
        }

        if (submittedQuestion.id === "q9") {
          setStepIndex(EIVA_PROGRESS_HIGHER_TOTAL);
          setProgressTotal(EIVA_PROGRESS_HIGHER_TOTAL);
          setProgressShowUpTo(false);
        }
      } catch (err) {
        console.error("Guest answer submit error:", err);
        setError("Failed to save answer in guest session.");
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      await fetchNextQuestion({
        session_id: sessionId,
        current_question_id: submittedQuestion.id,
        answer: submittedRaw,
      });

      // Only record the entry once the next question (or done) is in flight,
      // so the sidebar and the progress strip advance together.
      const displayAnswer = resolveAnswerLabel(submittedQuestion, submittedRaw);
      setAnsweredEntries((prev) => [
        {
          id: submittedQuestion.id,
          question: submittedQuestion.text,
          answer: submittedRaw,
          displayAnswer,
          type: submittedQuestion.type,
        },
        ...prev,
      ]);

      if (submittedQuestion.id === "q10") {
        setStepIndex(EIVA_PROGRESS_LOWER_TOTAL);
        setProgressTotal(EIVA_PROGRESS_LOWER_TOTAL);
        setProgressShowUpTo(false);
      }

      if (submittedQuestion.id === "q9") {
        setStepIndex(EIVA_PROGRESS_HIGHER_TOTAL);
        setProgressTotal(EIVA_PROGRESS_HIGHER_TOTAL);
        setProgressShowUpTo(false);
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? formatErrorMessage(caughtError.message)
          : "Something went wrong while saving your answer.",
      );
    } finally {
      setLoading(false);
    }
  }

  function toggleMultiSelectAnswer(optionValue: string) {
    if (!currentQuestion || currentQuestion.type !== "multi_select") {
      return;
    }

    setMultiSelectAnswer((prev) => {
      if (prev.includes(optionValue)) {
        return prev.filter((value) => value !== optionValue);
      }

      const maxSelections = currentQuestion.maxSelections ?? 2;

      if (prev.length >= maxSelections) {
        return prev;
      }

      return [...prev, optionValue];
    });
  }

  return (
    <main id="main-content" className={styles.shell} tabIndex={-1}>
      <div className={styles.backdrop} />
      <div className={styles.backdropVeil} />

      <motion.span
        className={`${styles.blob} ${styles.blobLeft}`}
        aria-hidden="true"
        animate={blobLeftAnimation}
        transition={blobTransition(10)}
      />
      <motion.span
        className={`${styles.blob} ${styles.blobRight}`}
        aria-hidden="true"
        animate={blobRightAnimation}
        transition={blobTransition(12)}
      />
      <motion.span
        className={`${styles.blob} ${styles.blobBottom}`}
        aria-hidden="true"
        animate={blobBottomAnimation}
        transition={blobTransition(9)}
      />

      <div className={styles.container}>
        <motion.section
          className={`${styles.hero} ${hasActiveSession ? styles.heroCompact : ""}`}
          {...heroEntrance}
        >
          <EivaMascotCard />

          <p className={styles.heroEyebrow}>
            <Sparkles size={14} aria-hidden="true" />
            Eiva check-in
          </p>
          <h1 className={styles.heroTitle}>
            {hasActiveSession
              ? "One gentle question at a time."
              : "A calmer way to check in with yourself."}
          </h1>
          <p className={styles.heroSubtitle}>
            {hasActiveSession
              ? "There are no perfect answers. Choose what feels closest right now."
              : "A short, private reflection that helps Eiva understand how to support you today."}
          </p>

          <div className={styles.heroActions}>
            {!hasActiveSession ? (
              <button
                className={styles.startButton}
                onClick={handleStartSession}
                disabled={loading || authLoading}
              >
                {authLoading
                  ? "Checking access..."
                  : loading && !sessionId
                    ? "Starting session..."
                    : "Begin my check-in"}
                {!authLoading && !(loading && !sessionId) ? (
                  <ArrowRight size={17} aria-hidden="true" />
                ) : null}
              </button>
            ) : (
              <span className={styles.sessionStartedBadge}>
                <span className={styles.sessionStartedDot} aria-hidden="true" />
                Session in progress
              </span>
            )}
            {!hasActiveSession ? (
              <div className={styles.heroMeta} aria-label="Session details">
                <span>
                  <Clock3 size={15} aria-hidden="true" />
                  About 2 minutes
                </span>
                <span>
                  <LockKeyhole size={15} aria-hidden="true" />
                  Private by design
                </span>
              </div>
            ) : null}
          </div>
        </motion.section>

        {showProgress ? (
          <div className={styles.progressRow}>
            <ProgressStrip
              current={stepIndex}
              total={progressTotal}
              showUpTo={progressShowUpTo}
            />
          </div>
        ) : null}

        {error ? (
          <section className={`${styles.statusCard} ${styles.errorCard}`}>
            <h2 className={styles.statusTitle}>Setup issue</h2>
            <p className={styles.statusBody}>{error}</p>
          </section>
        ) : null}

        {done ? (
          <section className={`${styles.statusCard} ${styles.successCard}`}>
            <h2 className={styles.statusTitle}>Assessment Complete</h2>
            <p className={styles.statusBody}>
              The guided flow reached the end successfully. Opening the Eiva
              chat so the user can continue with live AI support.
            </p>
          </section>
        ) : null}

        {showSidebar || questionState.showSkeleton || questionState.showQuestion ? (
          <div className={styles.contentGrid}>
            <div className={styles.mainColumn}>
              {questionState.showSkeleton ? <SkeletonCard /> : null}

              {currentQuestion && questionState.showQuestion ? (
                <motion.section
                  key={currentQuestion.id}
                  className={styles.card}
                  aria-labelledby={`question-${currentQuestion.id}`}
                  {...questionEntrance}
                >
                  <div className={styles.questionHeader}>
                    <p className={styles.questionEyebrow}>Today&apos;s check-in</p>
                    <span className={styles.questionStep}>
                      Question {stepIndex}
                    </span>
                  </div>
                  <h2
                    id={`question-${currentQuestion.id}`}
                    className={styles.questionTitle}
                  >
                    {currentQuestion.text}
                  </h2>

                  {currentQuestion.description ? (
                    <p className={styles.questionBody}>
                      {currentQuestion.description}
                    </p>
                  ) : null}

                  {currentQuestion.type === "multi_select" &&
                  currentQuestion.options ? (
                    <>
                      <p className={styles.selectionHint}>
                        Choose up to {currentQuestion.maxSelections ?? 2}.
                      </p>
                      <div className={styles.optionsGrid}>
                        {currentQuestion.options.map((option) => {
                          const isSelected = multiSelectAnswer.includes(option.value);

                          return (
                            <button
                              key={option.value}
                              className={`${styles.optionButton} ${
                                isSelected ? styles.optionButtonSelected : ""
                              }`}
                              onClick={() => toggleMultiSelectAnswer(option.value)}
                              disabled={
                                loading ||
                                (!isSelected &&
                                  multiSelectAnswer.length >=
                                    (currentQuestion.maxSelections ?? 2))
                              }
                              aria-pressed={isSelected}
                            >
                              <span
                                className={styles.optionIndicator}
                                aria-hidden="true"
                              >
                                {isSelected ? <Check size={16} /> : null}
                              </span>
                              <span className={styles.optionLabel}>
                                {option.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className={styles.actions}>
                        <button
                          className={styles.submitButton}
                          onClick={() =>
                            handleAnswerSubmit(JSON.stringify(multiSelectAnswer))
                          }
                          disabled={loading || multiSelectAnswer.length === 0}
                        >
                          {loading ? "Saving..." : "Continue"}
                        </button>
                      </div>
                    </>
                  ) : null}

                  {currentQuestion.type === "mcq" && currentQuestion.options ? (
                    <div className={styles.optionsGrid}>
                      {currentQuestion.options.map((option) => (
                        <button
                          key={option.value}
                          className={styles.optionButton}
                          onClick={() => handleAnswerSubmit(option.value)}
                          disabled={loading}
                        >
                          <span
                            className={styles.optionIndicator}
                            aria-hidden="true"
                          />
                          <span className={styles.optionLabel}>
                            {option.label}
                          </span>
                          <ArrowRight
                            className={styles.optionArrow}
                            size={17}
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {currentQuestion.type === "scale" && currentQuestion.scale ? (
                    <>
                      <p className={styles.scaleHint}>
                        <span>{currentQuestion.scale.minLabel}</span>
                        <span>{currentQuestion.scale.maxLabel}</span>
                      </p>
                      <div className={styles.scaleRow}>
                        {scaleOptions.map((value) => (
                          <button
                            key={value}
                            className={styles.scalePill}
                            onClick={() => handleAnswerSubmit(String(value))}
                            disabled={loading}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}

                  {currentQuestion.type === "text" ? (
                    <>
                      <label
                        className={styles.textAreaLabel}
                        htmlFor={`answer-${currentQuestion.id}`}
                      >
                        What would you like Eiva to understand?
                      </label>
                      <textarea
                        id={`answer-${currentQuestion.id}`}
                        className={styles.textArea}
                        value={textAnswer}
                        onChange={(event) => setTextAnswer(event.target.value)}
                        placeholder={
                          currentQuestion.placeholder || "Type your answer here"
                        }
                        rows={6}
                        disabled={loading}
                      />
                      <div className={styles.actions}>
                        <button
                          className={styles.submitButton}
                          onClick={() => handleAnswerSubmit(textAnswer)}
                          disabled={loading || textAnswer.trim().length === 0}
                        >
                          {loading ? "Saving..." : "Submit Answer"}
                        </button>
                        <p className={styles.secondaryText}>
                          Share only what feels comfortable.
                        </p>
                      </div>
                    </>
                  ) : null}
                </motion.section>
              ) : null}
            </div>

            {showSidebar ? (
              <aside
                className={styles.asideColumn}
                aria-label="Your answers so far"
              >
                <div className={styles.asideInner}>
                  <section className={styles.answersCard}>
                    <div className={styles.answersHeader}>
                      <div>
                        <p className={styles.answersEyebrow}>Your check-in</p>
                        <h3 className={styles.answersTitle}>Answers so far</h3>
                      </div>
                      <span className={styles.answersCount}>
                        {answeredEntries.length} / {progressTotal}
                      </span>
                    </div>

                    {answeredEntries.length === 0 ? (
                      <p className={styles.answersEmpty}>
                        No answers yet. Take your time with the first question.
                      </p>
                    ) : (
                      <ol className={styles.answersList}>
                        {answeredEntries.map((entry, index) => {
                          const entryNumber = answeredEntries.length - index;
                          return (
                            <AnswerEntryRow
                              key={`${entry.id}-${entryNumber}`}
                              entry={entry}
                              isLatest={index === 0 && !done}
                              indexLabel={`Q${entryNumber}`}
                            />
                          );
                        })}
                      </ol>
                    )}

                    {done ? (
                      <p className={styles.answersFooter}>
                        All {answeredEntries.length} answers captured. Opening
                        the Eiva chat in a moment.
                      </p>
                    ) : (
                      <p className={styles.answersFooter}>
                        <LockKeyhole size={14} aria-hidden="true" />
                        Your responses stay connected to this check-in.
                      </p>
                    )}
                  </section>
                </div>
              </aside>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}
