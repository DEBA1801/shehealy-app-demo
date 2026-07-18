import assert from "node:assert/strict";
import test from "node:test";

import {
  buildGuestChatRequestContext,
  GUEST_CHAT_MEMORY_MAX_LENGTH,
  GUEST_CHAT_RECENT_MESSAGE_LIMIT,
  type GuestChatContextMessage,
} from "./guestChatContext.ts";

function createMessage(
  index: number,
  sender_role: "assistant" | "healie",
): GuestChatContextMessage {
  return {
    sender_role,
    content: `Message ${index}`,
  };
}

test("guest context keeps the latest 20 messages and compacts older messages", () => {
  const messages = Array.from({ length: 31 }, (_, index) =>
    createMessage(index, index % 2 === 0 ? "assistant" : "healie"),
  );

  const context = buildGuestChatRequestContext(messages);

  assert.equal(context.chatHistory.length, GUEST_CHAT_RECENT_MESSAGE_LIMIT);
  assert.equal(context.chatHistory[0]?.content, "Message 11");
  assert.equal(context.chatHistory.at(-1)?.content, "Message 30");
  assert.match(context.conversationMemory ?? "", /Eiva: Message 0/);
  assert.match(context.conversationMemory ?? "", /Eiva: Message 10/);
});

test("guest context bounds individual messages and older memory", () => {
  const messages = Array.from({ length: 40 }, (_, index) => ({
    sender_role: index % 2 === 0 ? ("assistant" as const) : ("healie" as const),
    content: `${index} ${"x".repeat(2_500)}`,
  }));

  const context = buildGuestChatRequestContext(messages);

  assert.ok(
    context.chatHistory.every((entry) => entry.content.length <= 2_000),
  );
  assert.ok(
    (context.conversationMemory?.length ?? 0) <=
      GUEST_CHAT_MEMORY_MAX_LENGTH,
  );
});
