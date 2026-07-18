export type GuestChatContextMessage = {
  sender_role: "assistant" | "healie";
  content: string;
};

export type GuestChatHistoryEntry = {
  role: "user" | "assistant";
  content: string;
};

export const GUEST_CHAT_RECENT_MESSAGE_LIMIT = 20;
export const GUEST_CHAT_MEMORY_MAX_LENGTH = 3_000;

const GUEST_CHAT_MESSAGE_MAX_LENGTH = 2_000;
const GUEST_CHAT_MEMORY_EXCERPT_LENGTH = 240;

function normalizeContent(content: string): string {
  return content.replace(/\s+/g, " ").trim();
}

function createHistoryEntry(
  message: GuestChatContextMessage,
): GuestChatHistoryEntry {
  return {
    role: message.sender_role === "healie" ? "user" : "assistant",
    content: normalizeContent(message.content).slice(
      0,
      GUEST_CHAT_MESSAGE_MAX_LENGTH,
    ),
  };
}

function createMemoryLine(entry: GuestChatHistoryEntry): string {
  const speaker = entry.role === "user" ? "User" : "Eiva";
  const excerpt =
    entry.content.length > GUEST_CHAT_MEMORY_EXCERPT_LENGTH
      ? `${entry.content
          .slice(0, GUEST_CHAT_MEMORY_EXCERPT_LENGTH - 3)
          .trim()}...`
      : entry.content;

  return `${speaker}: ${excerpt}`;
}

export function buildGuestChatRequestContext(
  messages: GuestChatContextMessage[],
): {
  chatHistory: GuestChatHistoryEntry[];
  conversationMemory?: string;
} {
  const normalizedMessages = messages
    .map(createHistoryEntry)
    .filter((entry) => entry.content.length > 0);
  const recentStartIndex = Math.max(
    normalizedMessages.length - GUEST_CHAT_RECENT_MESSAGE_LIMIT,
    0,
  );
  const chatHistory = normalizedMessages.slice(recentStartIndex);
  const olderMessages = normalizedMessages.slice(0, recentStartIndex);
  const memoryLines: string[] = [];
  let memoryLength = 0;

  for (let index = olderMessages.length - 1; index >= 0; index -= 1) {
    const line = createMemoryLine(olderMessages[index]);
    const separatorLength = memoryLines.length > 0 ? 1 : 0;

    if (
      memoryLength + separatorLength + line.length >
      GUEST_CHAT_MEMORY_MAX_LENGTH
    ) {
      break;
    }

    memoryLines.unshift(line);
    memoryLength += separatorLength + line.length;
  }

  return {
    chatHistory,
    conversationMemory:
      memoryLines.length > 0 ? memoryLines.join("\n") : undefined,
  };
}
