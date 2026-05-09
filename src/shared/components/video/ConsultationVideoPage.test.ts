import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

test("doctor video consultation places prescription creation in the room sidebar", () => {
  const pageSource = readSource("src/shared/components/video/ConsultationVideoPage.tsx");
  const roomSource = readSource("src/shared/components/video/TwilioVideoRoom.tsx");
  const drawerSource = readSource("src/shared/components/video/DoctorVideoPrescriptionDrawer.tsx");
  const stylesSource = readSource("src/shared/components/video/ConsultationVideoPage.module.css");

  assert.match(pageSource, /sidePanelContent=/);
  assert.match(pageSource, /triggerInSidebar/);
  assert.match(roomSource, /sidePanelContent\?: ReactNode/);
  assert.match(roomSource, /Your browser may ask for camera and microphone permission/);
  assert.match(drawerSource, /Create Prescription/);
  assert.match(drawerSource, /styles\.prescriptionDockSidebar/);
  assert.match(
    drawerSource,
    /triggerInSidebar \? null : \([\s\S]*Draft privately during the call\. Patients see it after save\./
  );
  assert.match(stylesSource, /\.prescriptionDockSidebar/);
});
