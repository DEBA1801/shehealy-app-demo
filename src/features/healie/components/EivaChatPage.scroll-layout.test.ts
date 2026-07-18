import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const componentSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.tsx"),
  "utf8",
);

const routeSource = readFileSync(
  join(process.cwd(), "app/chat/page.tsx"),
  "utf8",
);

const cssSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.module.css"),
  "utf8",
);

function getCssBlock(className: string, containing: string): string {
  const blocks = [...cssSource.matchAll(
    new RegExp(`\\.${className} \\{(?<body>[\\s\\S]*?)\\n\\}`, "g"),
  )];
  const match = blocks.find((block) => block.groups?.body.includes(containing));

  assert.ok(match?.groups?.body, `Missing .${className} CSS block`);
  return match.groups.body;
}

test("EIVA chat keeps the composer stable while only messages scroll", () => {
  const shell = getCssBlock("shell", "height");
  const layout = getCssBlock("layout", "justify-content");
  const chatCard = getCssBlock("chatCard", "flex-direction");
  const messages = getCssBlock("messages", "overflow-y");
  const composer = getCssBlock("composer", "safe-area-inset-bottom");

  assert.match(shell, /height:\s*100%;/);
  assert.match(shell, /min-height:\s*0;/);
  assert.match(layout, /height:\s*100%;/);
  assert.match(layout, /min-height:\s*0;/);
  assert.match(chatCard, /height:\s*100%;/);
  assert.match(chatCard, /display:\s*flex;/);
  assert.match(chatCard, /flex-direction:\s*column;/);
  assert.match(chatCard, /overflow:\s*hidden;/);
  assert.match(messages, /flex:\s*1 1 auto;/);
  assert.match(messages, /overflow-y:\s*auto;/);
  assert.match(messages, /min-height:\s*0;/);
  assert.match(composer, /flex:\s*0 0 auto;/);
  assert.match(composer, /env\(safe-area-inset-bottom\)/);
});

test("EIVA chat auto-scrolls when the thinking indicator appears", () => {
  assert.match(componentSource, /\[messages,\s*loading,\s*sending\]/);
  assert.match(componentSource, /hasNewMessages \|\| sending/);
});

test("EIVA chat message text and bubbles stay compact", () => {
  const messageBubbles = getCssBlock("messageBubbleAssistant,[\\s\\S]*?\\.messageBubbleHealie", "font-size");
  const messageStacks = getCssBlock("messageStackAssistant,[\\s\\S]*?\\.messageStackHealie", "max-width");

  assert.match(messageBubbles, /font-size:\s*0\.91rem;/);
  assert.match(messageBubbles, /line-height:\s*1\.48;/);
  assert.match(messageStacks, /max-width:\s*min\(86%, 680px\);/);
});

test("EIVA chat uses a mobile app header and progressive disclosure", () => {
  assert.match(routeSource, /hidden w-\[min\(100%,1180px\)\]/);
  assert.match(routeSource, /hidden md:block/);
  assert.match(componentSource, /className=\{styles\.chatAppHeader\}/);
  assert.match(componentSource, /setIsMoodPanelOpen\(true\)/);
  assert.match(componentSource, /aria-labelledby="eiva-mood-meter-title"/);
  assert.match(
    componentSource,
    /id="eiva-chat-menu"[\s\S]*?className=\{styles\.chatMenu\}[\s\S]*?role="menu"/,
  );
  assert.doesNotMatch(componentSource, /className=\{styles\.rail\}/);
});

test("EIVA chat composer is compact, auto-growing, and accessible", () => {
  const composerSurface = getCssBlock("composerSurface", "min-height");
  const textArea = getCssBlock("textArea", "max-height");
  const sendButton = getCssBlock("sendButton", "border-radius");

  assert.match(componentSource, /placeholder="Message Eiva"/);
  assert.match(componentSource, /aria-label="Message Eiva"/);
  assert.match(componentSource, /rows=\{1\}/);
  assert.match(componentSource, /handleDraftChange/);
  assert.match(composerSurface, /border-radius:\s*25px;/);
  assert.match(textArea, /max-height:\s*120px;/);
  assert.match(sendButton, /border-radius:\s*999px;/);
  assert.match(componentSource, /Eiva supports, not diagnoses\./);
});
