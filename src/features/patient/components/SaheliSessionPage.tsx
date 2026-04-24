'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import type { MentalFlowQuestion } from '@/src/features/patient/lib/mentalFlow';
import {
  hasInitialSaheliSessionData,
  type InitialSaheliSessionData,
} from '@/src/features/patient/lib/patientPortalInitialState';
import styles from '@/src/features/patient/components/SaheliSessionPage.module.css';
import { clientAuthedFetchJson } from '@/src/shared/lib/clientSession';

type FlowNextResponse =
  | { done: true }
  | { done: false; question: MentalFlowQuestion }
  | { error: string };

type SaheliSessionPageProps = {
  initialAuthReady?: boolean;
  initialSessionDetail?: InitialSaheliSessionData | null;
};

function formatErrorMessage(message: string): string {
  if (message.includes('Please sign in to continue.')) {
    return 'Please sign in with your patient account before starting a Saheli session.';
  }

  if (message.includes('Complete patient onboarding')) {
    return 'Finish patient onboarding first so your Saheli session can be tied to your profile.';
  }

  return message;
}

export default function SaheliSessionPage({
  initialAuthReady = false,
  initialSessionDetail = null,
}: SaheliSessionPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasInitialSession = hasInitialSaheliSessionData(initialSessionDetail);
  const [sessionId, setSessionId] = useState<string | null>(
    hasInitialSession ? initialSessionDetail.session.id : null,
  );
  const [currentQuestion, setCurrentQuestion] =
    useState<MentalFlowQuestion | null>(
      hasInitialSession ? initialSessionDetail.question : null,
    );
  const [textAnswer, setTextAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(
    !initialAuthReady && !hasInitialSession,
  );
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(
    hasInitialSession ? initialSessionDetail.done : false,
  );
  const [handoffStarted, setHandoffStarted] = useState(false);
  const requestedSessionId = searchParams.get('session_id');

  const scaleOptions = useMemo(() => {
    if (!currentQuestion?.scale) {
      return [];
    }

    return Array.from(
      { length: currentQuestion.scale.max - currentQuestion.scale.min + 1 },
      (_, index) => currentQuestion.scale!.min + index
    );
  }, [currentQuestion]);

  useEffect(() => {
    let active = true;

    async function ensurePatientAccess() {
      const nextPath = requestedSessionId
        ? `/saheli-session?session_id=${requestedSessionId}`
        : '/saheli-session';

      try {
        if (
          hasInitialSaheliSessionData(initialSessionDetail) &&
          requestedSessionId === initialSessionDetail.session.id
        ) {
          setSessionId(initialSessionDetail.session.id);
          setDone(initialSessionDetail.done);
          setCurrentQuestion(initialSessionDetail.question);
          setTextAnswer('');
          setHandoffStarted(false);
          setError(null);
          setAuthLoading(false);
          setLoading(false);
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
              defaultErrorMessage: 'Failed to load your existing assessment session.',
            }
          );

          if (!active) {
            return;
          }

          setSessionId(detailData.session.id);
          setDone(detailData.done);
          setCurrentQuestion(detailData.question);
          setTextAnswer('');
          setHandoffStarted(false);
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        const message =
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while preparing your session.';

        if (
          message.includes('Please sign in') ||
          message.includes('session expired') ||
          message.includes('JWT')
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

    void ensurePatientAccess();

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
    const data: Exclude<FlowNextResponse, { error: string }> = await clientAuthedFetchJson(
      '/api/flow/next',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        onMissingSession: () => {
          router.replace('/auth?next=%2Fsaheli-session');
        },
        defaultErrorMessage: 'Failed to move to the next question.',
        body: JSON.stringify(payload),
      }
    );

    if (data.done) {
      setDone(true);
      setCurrentQuestion(null);
      setTextAnswer('');
      return;
    }

    setCurrentQuestion(data.question);
    setDone(false);
    setTextAnswer('');
  }

  async function handleStartSession() {
    setLoading(true);
    setError(null);
    setDone(false);
    setCurrentQuestion(null);
    setTextAnswer('');
    setHandoffStarted(false);

    try {
      const data: { session_id: string; question: MentalFlowQuestion } =
        await clientAuthedFetchJson(
        '/api/session/start',
        {
          method: 'POST',
          onMissingSession: () => {
            router.replace('/auth?next=%2Fsaheli-session');
          },
          defaultErrorMessage: 'Failed to start session.',
        }
      );

      setSessionId(data.session_id);
      setCurrentQuestion(data.question);
      setDone(false);
      setTextAnswer('');
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? formatErrorMessage(caughtError.message)
          : 'Something went wrong while starting the session.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAnswerSubmit(answerValue: string) {
    if (!sessionId || !currentQuestion) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await fetchNextQuestion({
        session_id: sessionId,
        current_question_id: currentQuestion.id,
        answer: answerValue,
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? formatErrorMessage(caughtError.message)
          : 'Something went wrong while saving your answer.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroTop}>
            <div>
              <p className={styles.eyebrow}>Saheli Session</p>
              <h1 className={styles.title}>A guided check-in before the chat</h1>
              <p className={styles.subtitle}>
                Begin with a calm emotional check-in so Saheli has context, then
                continue into the full AI conversation with a gentler starting
                point.
              </p>
            </div>

            <button
              className={styles.startButton}
              onClick={handleStartSession}
              disabled={loading || authLoading}
            >
              {authLoading
                ? 'Checking access...'
                : loading && !sessionId
                  ? 'Starting session...'
                  : 'Start Session'}
            </button>
          </div>

          <div className={styles.metaRow}>
            <div className={styles.metaPill}>
              <span className={styles.label}>Session</span>
              <span>{sessionId ?? 'Not started'}</span>
            </div>
            <div className={styles.metaPill}>
              <span className={styles.label}>State</span>
              <span>
                {done
                  ? 'Complete'
                  : currentQuestion
                    ? 'In progress'
                    : loading
                      ? 'Loading'
                      : 'Ready'}
              </span>
            </div>
          </div>
        </section>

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
              The guided flow reached the end successfully. Opening the Saheli
              chat so the user can continue with live AI support.
            </p>
          </section>
        ) : null}

        {currentQuestion ? (
          <section className={styles.card}>
            <h2 className={styles.questionTitle}>{currentQuestion.text}</h2>

            {currentQuestion.description ? (
              <p className={styles.questionBody}>
                {currentQuestion.description}
              </p>
            ) : null}

            {currentQuestion.type === 'mcq' && currentQuestion.options ? (
              <div className={styles.optionsGrid}>
                {currentQuestion.options.map((option) => (
                  <button
                    key={option.value}
                    className={styles.optionButton}
                    onClick={() => handleAnswerSubmit(option.value)}
                    disabled={loading}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}

            {currentQuestion.type === 'scale' && currentQuestion.scale ? (
              <>
                <p className={styles.scaleHint}>
                  {currentQuestion.scale.minLabel} to{' '}
                  {currentQuestion.scale.maxLabel}
                </p>
                <div className={styles.optionsGrid}>
                  {scaleOptions.map((value) => (
                    <button
                      key={value}
                      className={styles.optionButton}
                      onClick={() => handleAnswerSubmit(String(value))}
                      disabled={loading}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {currentQuestion.type === 'text' ? (
              <>
                <textarea
                  className={styles.textArea}
                  value={textAnswer}
                  onChange={(event) => setTextAnswer(event.target.value)}
                  placeholder={
                    currentQuestion.placeholder || 'Type your answer here'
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
                    {loading ? 'Saving...' : 'Submit Answer'}
                  </button>
                  <p className={styles.secondaryText}>
                    Share only what feels comfortable.
                  </p>
                </div>
              </>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
