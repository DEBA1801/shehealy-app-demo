import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

test("healer video consultation places prescription creation in the room sidebar", () => {
  const pageSource = readSource("src/shared/components/video/ConsultationVideoPage.tsx");
  const roomSource = readSource("src/shared/components/video/TwilioVideoRoom.tsx");
  const drawerSource = readSource("src/shared/components/video/HealerVideoPrescriptionDrawer.tsx");
  const stylesSource = readSource("src/shared/components/video/ConsultationVideoPage.module.css");

  assert.match(pageSource, /HealerVideoPrescriptionDrawer/);
  assert.match(pageSource, /sidePanelContent=/);
  assert.match(pageSource, /triggerInSidebar/);
  assert.match(roomSource, /sidePanelContent\?: ReactNode/);
  assert.match(roomSource, /Your browser may ask for camera and microphone permission/);
  assert.match(drawerSource, /Create Prescription/);
  assert.match(drawerSource, /styles\.prescriptionDockSidebar/);
  assert.match(
    drawerSource,
    /triggerInSidebar \? null : \([\s\S]*Draft privately during the call\. Healies see it after finalizing\./
  );
  assert.match(stylesSource, /\.prescriptionDockSidebar/);
});

test("healer video prescription drawer uses a draft-preview-finalize flow", () => {
  const drawerSource = readSource("src/shared/components/video/HealerVideoPrescriptionDrawer.tsx");
  const stylesSource = readSource("src/shared/components/video/ConsultationVideoPage.module.css");

  assert.match(drawerSource, /prescription-draft/);
  assert.match(drawerSource, /Save Draft &amp; Preview/);
  assert.match(drawerSource, /Edit Draft/);
  assert.match(drawerSource, /Finalize &amp; Complete Consultation/);
  assert.match(drawerSource, /send-prescription/);
  assert.match(drawerSource, /Draft saved/);
  assert.match(drawerSource, /className=\{styles\.drawerForm\}/);
  assert.match(stylesSource, /\.drawerForm/);
});

test("healer video prescription drawer saves drafts only when moving forward", () => {
  const drawerSource = readSource("src/shared/components/video/HealerVideoPrescriptionDrawer.tsx");

  assert.match(drawerSource, /Save Draft &amp; Preview/);
  assert.doesNotMatch(drawerSource, /:\s*"Save Draft"/);
  assert.doesNotMatch(drawerSource, /void saveDraft\(\);/);
  assert.doesNotMatch(drawerSource, /setTimeout\(\(\) => \{/);
  assert.doesNotMatch(drawerSource, /autosaveTimeoutRef/);
  assert.doesNotMatch(drawerSource, /Could not autosave/);
  assert.doesNotMatch(drawerSource, /saveDraft\(\{ silent: true \}\)/);
});
