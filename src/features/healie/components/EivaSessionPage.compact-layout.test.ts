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

test("EIVA session route allows natural document scrolling at every viewport", () => {
  assert.match(routeSource, /flex min-h-dvh flex-col overflow-x-hidden/);
  assert.doesNotMatch(routeSource, /min-\[901px\]:h-dvh/);
  assert.doesNotMatch(routeSource, /min-\[901px\]:overflow-hidden/);
  assert.match(routeSource, /min-h-0 flex-1/);
  assert.match(routeSource, /\[&_header\]:mb-4/);
});

test("EIVA session page uses one accessible scrolling surface", () => {
  const shell = getCssBlock("shell", "min-height");
  const container = getCssBlock("container", "grid-template-rows");
  const contentGrid = getCssBlock("contentGrid", "grid-template-columns");
  const card = getCssBlock("card", "flex-direction");
  const answersCard = getCssBlock("answersCard", "grid-template-rows");
  const answersList = getCssBlock("answersList", "overflow-y");

  assert.match(shell, /min-height:\s*100%;/);
  assert.match(shell, /overflow:\s*visible;/);
  assert.match(container, /grid-template-rows:\s*auto;/);
  assert.match(contentGrid, /align-items:\s*start;/);
  assert.doesNotMatch(card, /overflow-y:\s*auto;/);
  assert.match(answersCard, /max-height:\s*calc\(100dvh - 40px\);/);
  assert.match(answersCard, /grid-template-rows:\s*auto minmax\(0, 1fr\) auto;/);
  assert.match(answersList, /overflow-y:\s*auto;/);
});

test("EIVA session establishes a focused, touch-friendly question hierarchy", () => {
  const hero = getCssBlock("hero", "padding");
  const heroTitle = getCssBlock("heroTitle", "font-size");
  const heroSubtitle = getCssBlock("heroSubtitle", "font-size");
  const heroActions = getCssBlock("heroActions", "flex-wrap");
  const questionTitle = getCssBlock("questionTitle", "font-size");
  const card = getCssBlock("card", "padding");
  const optionButton = getCssBlock("optionButton", "min-height");

  assert.match(componentSource, /A calmer way to check in with yourself\./);
  assert.match(
    componentSource,
    /A short, private reflection that helps Eiva understand how to support you today\./,
  );
  assert.match(componentSource, /About 2 minutes/);
  assert.match(componentSource, /Private by design/);
  assert.match(hero, /padding:\s*30px 120px 30px 32px;/);
  assert.match(heroTitle, /font-size:\s*clamp\(1\.7rem, 3vw, 2\.55rem\);/);
  assert.match(heroSubtitle, /font-size:\s*0\.95rem;/);
  assert.match(heroActions, /flex-wrap:\s*wrap;/);
  assert.match(questionTitle, /font-size:\s*clamp\(1\.65rem, 3vw, 2\.35rem\);/);
  assert.match(card, /padding:\s*clamp\(26px, 4vw, 42px\);/);
  assert.match(optionButton, /min-height:\s*62px;/);
  assert.match(optionButton, /font-size:\s*0\.88rem;/);
});

test("EIVA session adapts the interaction for narrow screens", () => {
  assert.match(
    cssSource,
    /@media \(max-width: 900px\)[\s\S]*?\.contentGrid \{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\);/,
  );
  assert.match(
    cssSource,
    /@media \(max-width: 900px\)[\s\S]*?\.answersCard \{[\s\S]*?max-height:\s*none;/,
  );
  assert.match(
    cssSource,
    /@media \(max-width: 640px\)[\s\S]*?\.optionsGrid \{[\s\S]*?grid-template-columns:\s*1fr;/,
  );
  assert.match(
    cssSource,
    /@media \(max-width: 640px\)[\s\S]*?\.mascot \{[\s\S]*?transform:\s*none;/,
  );
});
