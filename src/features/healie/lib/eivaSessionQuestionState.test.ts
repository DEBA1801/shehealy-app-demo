import test from "node:test";
import assert from "node:assert/strict";

import { getEivaSessionQuestionState } from "./eivaSessionQuestionState.ts";

test("shows skeleton while waiting for the next question in an active session", () => {
  const state = getEivaSessionQuestionState({
    loading: true,
    sessionId: "session-123",
    currentQuestionId: null,
    done: false,
  });

  assert.equal(state.isAwaitingNext, true);
  assert.equal(state.showSkeleton, true);
  assert.equal(state.showQuestion, false);
});

test("keeps the current question visible when loading has not cleared it yet", () => {
  const state = getEivaSessionQuestionState({
    loading: true,
    sessionId: "session-123",
    currentQuestionId: "q3",
    done: false,
  });

  assert.equal(state.isAwaitingNext, false);
  assert.equal(state.showSkeleton, false);
  assert.equal(state.showQuestion, true);
});
