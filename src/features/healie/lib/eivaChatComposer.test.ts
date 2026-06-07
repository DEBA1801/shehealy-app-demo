import assert from "node:assert/strict";
import test from "node:test";

import { getComposerEnterBehavior } from "./eivaChatComposer.ts";

test("plain enter sends the message", () => {
  const behavior = getComposerEnterBehavior({
    key: "Enter",
    shiftKey: false,
    isComposing: false,
    keyCode: 13,
  });

  assert.equal(behavior, "send");
});

test("shift enter inserts a newline", () => {
  const behavior = getComposerEnterBehavior({
    key: "Enter",
    shiftKey: true,
    isComposing: false,
    keyCode: 13,
  });

  assert.equal(behavior, "newline");
});

test("enter during ime composition does not send", () => {
  const behavior = getComposerEnterBehavior({
    key: "Enter",
    shiftKey: false,
    isComposing: true,
    keyCode: 13,
  });

  assert.equal(behavior, "newline");
});

test("enter with ime composition key code 229 does not send", () => {
  const behavior = getComposerEnterBehavior({
    key: "Enter",
    shiftKey: false,
    isComposing: false,
    keyCode: 229,
  });

  assert.equal(behavior, "newline");
});
