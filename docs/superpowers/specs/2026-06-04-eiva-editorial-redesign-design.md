# Eiva Editorial Redesign

## Goal

Redesign the public `/eiva` page so it feels elegant, calm, and editorial, while keeping the underlying message centered on Eiva as an emotionally supportive SheHealy concept.

The new page should feel more premium and visually intentional than the current version by:

- Introducing mixed image placeholders that suggest future photography and product storytelling
- Reworking the page structure with stronger visual rhythm and more breathing room
- Adding tasteful motion that supports the wellness tone without feeling gimmicky
- Preserving the current emotional message while allowing the layout and hierarchy to change substantially

## Scope

This work applies to:

- `src/features/public/eiva/EivaPage.tsx`
- Any new lightweight inline data structures or presentational helpers kept inside that file

This redesign should stay within the existing page implementation unless a very small helper extraction becomes clearly useful during implementation.

## Design Direction

The approved direction is:

- Calm wellness editorial
- Mixed placeholder imagery: editorial lifestyle frames plus soft product mockup panels
- Bold structural rework rather than a light polish
- Added motion where it improves atmosphere, hierarchy, and interaction feedback

The result should feel less like a generic startup landing page and more like a carefully art-directed concept story.

## Core Experience

The page should read as a visual narrative with clear pacing:

1. A high-impact opening composition that introduces Eiva emotionally
2. A softer editorial story section that explains the emotional starting point
3. A future-vision section that makes the product concept feel more tangible
4. A gallery-like sequence of placeholder moments that makes the concept feel alive
5. A grounded final feedback/waitlist section that still feels refined and warm

The page should use asymmetry, whitespace, and image-led transitions so it does not feel like a stack of repeated glass cards.

## Layout Changes

### 1. Hero Rebuild

Replace the current centered hero with a more editorial first viewport.

The hero should include:

- A strong left-side copy column with the main headline and supporting message
- A right-side visual cluster with the mascot and at least two secondary placeholder image frames
- Softer ambient background layers with a lighter, more natural palette than the current pink-purple-heavy treatment
- A more refined CTA row that still points users toward waitlist and feedback actions

The hero should feel curated and dimensional rather than symmetric and app-like.

### 2. Story Rhythm

Rebuild the middle of the page into alternating text-and-image compositions instead of repeating similarly styled panels.

Expected rhythm:

- One quieter text-led emotional section
- One future-vision split layout with a strong supporting visual
- One image-gallery or collage-style section using placeholders to imply future lifestyle/product storytelling
- One benefits/promise section that is cleaner and less grid-heavy than the current repeated card layout

The section order may change if needed for a more elegant reading flow, but the narrative must still move from emotional need to future possibility to user input.

### 3. Placeholder Imagery

Add intentional image placeholders throughout the page.

The placeholders should be treated as designed editorial assets, not blank gray boxes.

Expected placeholder families:

- Lifestyle frame placeholders suggesting desk, bedside, home, or quiet routine moments
- Product concept placeholders suggesting packaging, device presence, or tactile object photography
- Soft abstract texture or material placeholders that help break up long text sequences

Each placeholder should include enough visual treatment to look deliberate:

- Gentle gradients
- Framed captions or labels where helpful
- Subtle overlays, borders, and shadows
- Rounded geometry consistent with the page system

If placeholder text is used, it should be minimal and poetic rather than obviously temporary.

### 4. Waitlist / Feedback Refresh

Keep the interactive reaction and placement selection behavior, but present it in a more premium final section.

The final section should:

- Feel like a quiet invitation rather than a hard conversion block
- Integrate one strong visual placeholder or mascot composition
- Keep the current stateful selection UI
- Improve spacing, typography, and hierarchy so the controls feel part of the design system

## Motion Direction

Motion should be present, but restrained.

Allowed motion patterns:

- Slow-floating background shapes
- Gentle image drift or parallax-like movement on hero and gallery visuals
- Staggered reveal timing across copy and cards
- Light hover lift on CTAs and selected interactive chips
- Soft opacity/translate transitions for section entry

Motion rules:

- Avoid constant busy animation across the whole page
- Preserve readability first
- Respect the existing reveal system where possible
- Keep the emotional tone calm, slow, and breathable

## Typography And Visual System

The redesign should use the existing site typography primitives, but the page hierarchy should feel more editorial.

Guidelines:

- Larger, more confident display moments
- More whitespace around headings and section transitions
- Reduced repetition of all-caps labels unless they add structure
- Softer neutral surfaces with selective accent use
- Fewer repeated frosted-glass treatments

Color direction:

- Keep the palette within the existing SheHealy language
- Shift toward softer creams, blush neutrals, muted lilac, and warm ink contrast
- Reduce the feeling of saturated decorative gradients dominating every section

## Content Handling

The redesign may re-sequence and tighten visible copy, but it should not change the core product story:

- Eiva is a gentle emotional-support concept
- It may eventually become a physical companion
- The team is seeking early interest and directional feedback

The page should remain emotionally warm and human, but the copy presentation should become cleaner and less repetitive where implementation sees opportunities.

## Implementation Approach

Recommended implementation approach:

1. Rework the `EivaPage` section structure and composition directly in `src/features/public/eiva/EivaPage.tsx`.
2. Introduce new placeholder data arrays and small internal presentational fragments only if they reduce repetition.
3. Reuse `SectionReveal`, `motion`, `Image`, and the existing header integration.
4. Keep the reaction/placement local state and feedback summary behavior.
5. Replace repeated section styling with more varied editorial layouts, larger image compositions, and a more cohesive spacing system.

Avoid:

- Adding a large component tree for a single page
- Introducing fake product claims or new conceptual features not already implied by the page
- Turning the redesign into a dark, highly saturated, or aggressively animated experience

## Responsive Behavior

The page must remain elegant on both desktop and mobile.

Responsive expectations:

- Hero visual cluster should stack cleanly without losing impact
- Placeholder galleries should collapse into readable single-column or two-up rhythms
- Copy should keep generous spacing without causing oversized empty gaps
- CTA and chip interactions should remain easy to tap on smaller screens

## Testing

Implementation should be verified with:

1. Project typecheck if the edited page participates in the checked frontend bundle.
2. Manual browser review of `http://localhost:3000/eiva`.
3. Desktop and mobile visual inspection of:
   - Hero composition
   - Placeholder imagery rhythm
   - Motion smoothness and restraint
   - Final interactive feedback section

Manual verification should confirm:

- The page feels materially more elegant and editorial than before
- Placeholder imagery looks intentional instead of unfinished
- Motion enhances the experience without overwhelming it
- The emotional narrative is still clear from top to bottom

## Out Of Scope

This redesign should not include:

- Backend or API changes
- Waitlist form integration changes
- New page routes
- New CMS or content pipelines
- Reworking unrelated public-site components unless required for this page to render correctly

## Success Criteria

The redesign is successful if:

- `/eiva` feels like a premium calm-wellness editorial page
- The hero immediately feels richer through a mixed visual composition
- Image placeholders create a believable sense of future lifestyle and product storytelling
- The page structure has stronger rhythm and less repeated card sameness
- Motion feels polished, calm, and intentional
- The final waitlist/feedback section remains interactive and visually integrated
