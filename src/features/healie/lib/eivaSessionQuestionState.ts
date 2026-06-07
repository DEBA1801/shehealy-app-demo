type EivaSessionQuestionStateInput = {
  loading: boolean;
  sessionId: string | null;
  currentQuestionId: string | null;
  done: boolean;
};

export function getEivaSessionQuestionState({
  loading,
  sessionId,
  currentQuestionId,
  done,
}: EivaSessionQuestionStateInput) {
  const isFirstLoad = loading && !sessionId;
  const isAwaitingNext =
    loading && Boolean(sessionId) && !done && currentQuestionId === null;
  const showSkeleton = isFirstLoad || isAwaitingNext;
  const showQuestion = Boolean(currentQuestionId) && !isAwaitingNext;

  return {
    isFirstLoad,
    isAwaitingNext,
    showSkeleton,
    showQuestion,
  };
}
