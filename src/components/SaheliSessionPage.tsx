'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { supabase } from '@/lib/supabase';
import type { MentalFlowQuestion } from '@/src/lib/mentalFlow';
import styles from '@/src/components/SaheliSessionPage.module.css';

type StartSessionResponse =
  | { session_id: string }
  | { error: string };

type FlowNextResponse =
  | { done: true }
  | { done: false; question: MentalFlowQuestion }
  | { error: string };

type SessionDetailResponse =
  | {
      session: {
        id: string;
        status: string;
        started_at: string | null;
        last_activity_at: string | null;
        completed_at: string | null;
      };
      done: boolean;
      question: MentalFlowQuestion | null;
    }
  | { error: string };

function formatErrorMessage(message: string): string {
  if (message.includes('Please sign in to continue.')) {
    return 'Please sign in with your patient account before starting a Saheli session.';
  }

  if (message.includes('Complete patient onboarding')) {
    return 'Finish patient onboarding first so your Saheli session can be tied to your profile.';
  }

  return message;
}

export default function SaheliSessionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] =
    useState<MentalFlowQuestion | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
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
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          router.replace(`/patient/auth?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        const response = await fetch('/api/patient/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const data = (await response.json()) as
          | { profile_complete?: boolean; error?: string }
          | { authenticated?: boolean; error?: string };

        if (!active) {
          return;
        }

        if (!response.ok || !('profile_complete' in data) || !data.profile_complete) {
          router.replace(`/patient/auth?next=${encodeURIComponent(nextPath)}`);
          return;
        }

        if (requestedSessionId) {
          setLoading(true);
          setError(null);

          const detailResponse = await fetch(
            `/api/session/detail?session_id=${encodeURIComponent(requestedSessionId)}`,
            {
              headers: {
                Authorization: `Bearer ${session.access_token}`,
              },
            }
          );

          const detailData = (await detailResponse.json()) as SessionDetailResponse;

          if (!active) {
            return;
          }

          if (!detailResponse.ok || 'error' in detailData) {
            throw new Error(
              'error' in detailData
                ? detailData.error
                : 'Failed to load your existing assessment session.'
            );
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
          router.replace(`/patient/auth?next=${encodeURIComponent(nextPath)}`);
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
  }, [requestedSessionId, router]);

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
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      router.replace('/patient/auth?next=/saheli-session');
      throw new Error('Please sign in to continue.');
    }

    const response = await fetch('/api/flow/next', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as FlowNextResponse;

    if (!response.ok || 'error' in data) {
      throw new Error(
        'error' in data ? formatErrorMessage(data.error) : 'Failed to move to the next question.'
      );
    }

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
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      router.replace('/patient/auth?next=/saheli-session');
      return;
    }

    setLoading(true);
    setError(null);
    setDone(false);
    setCurrentQuestion(null);
    setTextAnswer('');
    setHandoffStarted(false);

    try {
      const response = await fetch('/api/session/start', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const data = (await response.json()) as StartSessionResponse;

      if (!response.ok || !('session_id' in data)) {
        throw new Error(
          'error' in data ? formatErrorMessage(data.error) : 'Failed to start session.'
        );
      }

      setSessionId(data.session_id);

      await fetchNextQuestion({
        session_id: data.session_id,
      });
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
