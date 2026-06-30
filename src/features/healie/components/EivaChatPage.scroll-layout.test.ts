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
  const chatCard = getCssBlock("chatCard", "grid-template-rows");
  const messages = getCssBlock("messages", "overflow-y");

  assert.match(chatCard, /height:\s*calc\(100dvh - 80px\);/);
  assert.match(chatCard, /max-height:\s*calc\(100dvh - 80px\);/);
  assert.match(chatCard, /grid-template-rows:\s*auto minmax\(0, 1fr\) auto;/);
  assert.match(chatCard, /overflow:\s*hidden;/);
  assert.match(messages, /overflow-y:\s*auto;/);
  assert.match(messages, /min-height:\s*0;/);
  assert.match(cssSource, /\.chatCard \{[\s\S]*?order:\s*1;[\s\S]*?height:\s*min\(720px, calc\(100dvh - 40px\)\);/);
  assert.match(cssSource, /\.rail \{[\s\S]*?order:\s*2;[\s\S]*?position:\s*static;/);
});

test("EIVA chat auto-scrolls when the thinking indicator appears", () => {
  assert.match(componentSource, /\[messages,\s*loading,\s*sending\]/);
  assert.match(componentSource, /hasNewMessages \|\| sending/);
});
