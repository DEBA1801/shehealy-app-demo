import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const componentSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaChatPage.tsx"),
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
  const layout = getCssBlock("layout", "grid-template-columns");
  const rail = getCssBlock("rail", "overflow");
  const chatCard = getCssBlock("chatCard", "grid-template-rows");
  const messages = getCssBlock("messages", "overflow-y");

  assert.match(shell, /height:\s*100%;/);
  assert.match(shell, /min-height:\s*0;/);
  assert.match(layout, /height:\s*100%;/);
  assert.match(layout, /min-height:\s*0;/);
  assert.match(rail, /height:\s*100%;/);
  assert.match(rail, /overflow:\s*hidden;/);
  assert.match(chatCard, /height:\s*100%;/);
  assert.match(chatCard, /max-height:\s*100%;/);
  assert.match(chatCard, /grid-template-rows:\s*auto minmax\(0, 1fr\) auto;/);
  assert.match(chatCard, /overflow:\s*hidden;/);
  assert.match(messages, /grid-row:\s*2;/);
  assert.match(messages, /overflow-y:\s*auto;/);
  assert.match(messages, /min-height:\s*0;/);
  assert.match(cssSource, /\.chatCard \{[\s\S]*?order:\s*1;[\s\S]*?height:\s*100%;/);
  assert.match(cssSource, /\.rail \{[\s\S]*?order:\s*2;[\s\S]*?overflow:\s*hidden;/);
});

test("EIVA chat auto-scrolls when the thinking indicator appears", () => {
  assert.match(componentSource, /\[messages,\s*loading,\s*sending\]/);
  assert.match(componentSource, /hasNewMessages \|\| sending/);
});

test("EIVA chat message text stays compact", () => {
  const messageBubbles = getCssBlock("messageBubbleAssistant,[\\s\\S]*?\\.messageBubbleHealie", "font-size");

  assert.match(messageBubbles, /font-size:\s*0\.84rem;/);
  assert.match(messageBubbles, /line-height:\s*1\.45;/);
});
