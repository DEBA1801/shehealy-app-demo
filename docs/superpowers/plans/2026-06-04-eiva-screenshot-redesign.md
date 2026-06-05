# Eiva Screenshot Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/eiva` so it follows the approved screenshot with a soft editorial hero, quote and chat mockup sections, icon-based value cards, memory/development story panels, and a polished final CTA area.

**Architecture:** Keep the work inside `src/features/public/eiva/EivaPage.tsx` by replacing the current section composition with screenshot-matched data arrays and section blocks. Add a layout contract test that verifies the new visual structure through source assertions, then validate the page with typecheck.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind utility classes, Framer Motion, Node test runner

---

### Task 1: Lock the screenshot layout contract with a failing test

**Files:**
- Create: `src/features/public/eiva/EivaPage.layout.test.ts`
- Modify: `src/features/public/eiva/EivaPage.tsx`
- Test: `src/features/public/eiva/EivaPage.layout.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const componentPath = path.join(
  process.cwd(),
  'src/features/public/eiva/EivaPage.tsx',
);

function readComponent(): string {
  return readFileSync(componentPath, 'utf8');
}

test('eiva page matches the screenshot section structure', () => {
  const component = readComponent();

  assert.match(component, /Introducing Eiva/);
  assert.match(component, /Meet Eiva\./);
  assert.match(component, /It&apos;s okay to feel everything\./);
  assert.match(component, /How are you feeling today\?/);
  assert.match(component, /What makes Eiva different\?/);
  assert.match(component, /Imagine having a companion who remembers\./);
  assert.match(component, /Built carefully\. For people\./);
  assert.match(component, /The future of support may feel a little more personal\./);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/features/public/eiva/EivaPage.layout.test.ts`
Expected: FAIL because the existing page does not yet contain the screenshot-specific section wording and structure.

- [ ] **Step 3: Write minimal implementation**

```tsx
// Rebuild EivaPage with screenshot-aligned sections and copy.
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/features/public/eiva/EivaPage.layout.test.ts`
Expected: PASS with the new screenshot-driven copy and sections present.

- [ ] **Step 5: Commit**

```bash
git add src/features/public/eiva/EivaPage.layout.test.ts src/features/public/eiva/EivaPage.tsx
git commit -m "feat: redesign eiva page to match screenshot"
```

### Task 2: Implement screenshot-faithful hero, story, and mock conversation sections

**Files:**
- Modify: `src/features/public/eiva/EivaPage.tsx`
- Test: `src/features/public/eiva/EivaPage.layout.test.ts`

- [ ] **Step 1: Add data for story bullets, quick feelings, value cards, and quote content**

```tsx
const feelingBullets = [
  'The overthinking.',
  'The loneliness.',
  'The anxiety that arrives for no reason.',
  'The feelings you can’t quite explain.',
] as const;
```

- [ ] **Step 2: Rebuild the hero into a screenshot-style two-column layout**

```tsx
<section className="relative overflow-hidden">
  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,237,255,0.95),transparent_24%),linear-gradient(180deg,#fffdfd_0%,#f7efff_100%)]" />
  <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-6 sm:px-8 lg:px-10">
    <PublicSiteHeader currentPath="/eiva" navLinks={eivaNavLinks} />
    <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
      {/* screenshot-style copy + mascot visual */}
    </div>
  </div>
</section>
```

- [ ] **Step 3: Add the “It’s okay to feel everything” and “How are you feeling today?” sections**

```tsx
<SectionReveal as="section">
  {/* left text and right quote card */}
</SectionReveal>

<SectionReveal as="section">
  {/* side mascot card + center chat mockup + right annotation */}
</SectionReveal>
```

- [ ] **Step 4: Run test to verify the screenshot section wording still passes**

Run: `npm test -- src/features/public/eiva/EivaPage.layout.test.ts`
Expected: PASS

### Task 3: Implement the value cards, memory panel, development card, and final CTA section

**Files:**
- Modify: `src/features/public/eiva/EivaPage.tsx`
- Test: `src/features/public/eiva/EivaPage.layout.test.ts`

- [ ] **Step 1: Add a six-card benefits row matching the screenshot rhythm**

```tsx
const featureCards = [
  { title: 'Listens First', body: '...' },
  { title: 'Checks In', body: '...' },
  { title: 'Grows With You', body: '...' },
  { title: 'Guided Support', body: '...' },
  { title: 'Always Here', body: '...' },
  { title: 'Built Responsibly', body: '...' },
] as const;
```

- [ ] **Step 2: Build the large memory section and the “Built carefully. For people.” development panel**

```tsx
<SectionReveal as="section">
  {/* memory card with mascot, quote mark, and message bubble */}
</SectionReveal>

<SectionReveal as="section">
  {/* development copy and sketch-style placeholder artwork */}
</SectionReveal>
```

- [ ] **Step 3: Refresh the final CTA section and footer line to match the screenshot tone**

```tsx
<SectionReveal as="section" id="interest">
  {/* mascot + heading + two CTAs */}
</SectionReveal>
```

- [ ] **Step 4: Run test to verify layout contract still passes**

Run: `npm test -- src/features/public/eiva/EivaPage.layout.test.ts`
Expected: PASS

### Task 4: Verify the redesign end-to-end

**Files:**
- Modify: `src/features/public/eiva/EivaPage.tsx`
- Test: `src/features/public/eiva/EivaPage.layout.test.ts`

- [ ] **Step 1: Run the page layout contract test**

Run: `npm test -- src/features/public/eiva/EivaPage.layout.test.ts`
Expected: PASS

- [ ] **Step 2: Run the project typecheck**

Run: `npm run typecheck`
Expected: PASS with no TypeScript errors from the Eiva page rewrite.

- [ ] **Step 3: Manually review the page in the local app**

Run: `npm run dev`
Expected: Local server starts so `/eiva` can be inspected against the screenshot for section order, spacing, palette, and CTA hierarchy.

- [ ] **Step 4: Commit**

```bash
git add src/features/public/eiva/EivaPage.tsx src/features/public/eiva/EivaPage.layout.test.ts
git commit -m "feat: implement screenshot-led eiva landing page"
```
