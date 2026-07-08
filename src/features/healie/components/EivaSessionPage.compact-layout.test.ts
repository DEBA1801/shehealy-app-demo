import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const routeSource = readFileSync(
  join(process.cwd(), "app/eiva-session/page.tsx"),
  "utf8",
);

const componentSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaSessionPage.tsx"),
  "utf8",
);

const cssSource = readFileSync(
  join(process.cwd(), "src/features/healie/components/EivaSessionPage.module.css"),
  "utf8",
);

function getCssBlock(className: string, containing: string): string {
  const blocks = [
    ...cssSource.matchAll(
      new RegExp(`\\.${className} \\{(?<body>[\\s\\S]*?)\\n\\}`, "g"),
    ),
  ];
  const match = blocks.find((block) => block.groups?.body.includes(containing));

  assert.ok(match?.groups?.body, `Missing .${className} CSS block`);
  return match.groups.body;
}

test("EIVA session route constrains the page to one viewport", () => {
  assert.match(routeSource, /flex h-dvh flex-col overflow-hidden/);
  assert.match(routeSource, /min-h-0 flex-1/);
  assert.match(routeSource, /\[&_header\]:mb-4/);
});

test("EIVA session page keeps compact panels inside the available height", () => {
  const shell = getCssBlock("shell", "height");
  const container = getCssBlock("container", "grid-template-rows");
  const contentGrid = getCssBlock("contentGrid", "grid-template-columns");
  const card = getCssBlock("card", "overflow-y");
  const answersCard = getCssBlock("answersCard", "grid-template-rows");
  const answersList = getCssBlock("answersList", "overflow-y");

  assert.match(shell, /height:\s*100%;/);
  assert.match(shell, /min-height:\s*0;/);
  assert.match(container, /height:\s*100%;/);
  assert.match(container, /grid-template-rows:\s*auto auto minmax\(0, 1fr\);/);
  assert.match(contentGrid, /min-height:\s*0;/);
  assert.match(card, /height:\s*100%;/);
  assert.match(card, /overflow-y:\s*auto;/);
  assert.match(answersCard, /height:\s*100%;/);
  assert.match(answersCard, /grid-template-rows:\s*auto minmax\(0, 1fr\) auto;/);
  assert.match(answersList, /overflow-y:\s*auto;/);
});

test("EIVA session hero and question card use compact spacing", () => {
  const hero = getCssBlock("hero", "padding");
  const heroTitle = getCssBlock("heroTitle", "white-space");
  const heroSubtitle = getCssBlock("heroSubtitle", "white-space");
  const heroActions = getCssBlock("heroActions", "flex-wrap");
  const questionTitle = getCssBlock("questionTitle", "white-space");
  const card = getCssBlock("card", "padding");
  const optionButton = getCssBlock("optionButton", "min-height");

  assert.match(componentSource, /Eiva assessment/);
  assert.match(
    componentSource,
    /Let&apos;s answer a few questions so EIVA can understand you better\./,
  );
  assert.doesNotMatch(componentSource, /A gentle check-in before the chat/);
  assert.doesNotMatch(componentSource, /Begin with a calm emotional check-in/);
  assert.match(hero, /padding:\s*18px 24px;/);
  assert.match(heroTitle, /font-size:\s*clamp\(1\.14rem, 1\.8vw, 1\.42rem\);/);
  assert.match(heroTitle, /white-space:\s*nowrap;/);
  assert.match(heroSubtitle, /font-size:\s*0\.82rem;/);
  assert.match(heroSubtitle, /white-space:\s*nowrap;/);
  assert.match(heroActions, /flex-wrap:\s*nowrap;/);
  assert.match(questionTitle, /font-size:\s*clamp\(0\.84rem, 1\.3vw, 1\.02rem\);/);
  assert.match(questionTitle, /padding-bottom:\s*6px;/);
  assert.match(questionTitle, /white-space:\s*nowrap;/);
  assert.match(card, /padding:\s*22px 24px;/);
  assert.match(optionButton, /min-height:\s*44px;/);
  assert.match(optionButton, /font-size:\s*0\.76rem;/);
});
