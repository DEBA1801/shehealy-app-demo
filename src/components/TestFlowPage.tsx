'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { MentalFlowQuestion } from '@/src/lib/mentalFlow';
import styles from '@/src/components/TestFlowPage.module.css';

type StartSessionResponse =
  | { session_id: string }
  | { error: string };

type FlowNextResponse =
  | { done: true }
  | { done: false; question: MentalFlowQuestion }
  | { error: string };

function formatErrorMessage(message: string): string {
  if (message.includes('No patient profile found.')) {
    return 'No test patient is available yet. Create one auth user in Supabase and add a matching row in patient_profiles, or set TEST_PATIENT_USER_ID in .env.local.';
  }

  return message;
}

export default function TestFlowPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] =
    useState<MentalFlowQuestion | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [handoffStarted, setHandoffStarted] = useState(false);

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
    const response = await fetch('/api/flow/next', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
    setLoading(true);
    setError(null);
    setDone(false);
    setCurrentQuestion(null);
    setTextAnswer('');
    setHandoffStarted(false);

    try {
      const response = await fetch('/api/session/start', {
        method: 'POST',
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
              disabled={loading}
            >
              {loading && !sessionId ? 'Starting session...' : 'Start Session'}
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
