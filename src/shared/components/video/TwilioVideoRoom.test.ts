import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

test("twilio video room keeps the local preview draggable inside the call stage", () => {
  const source = readSource("src/shared/components/video/TwilioVideoRoom.tsx");
  const styles = readSource("src/shared/components/video/ConsultationVideoPage.module.css");

  assert.match(source, /const stageRef = useRef<HTMLDivElement \| null>\(null\)/);
  assert.match(source, /function clampLocalPreviewPosition/);
  assert.match(source, /function startPreviewDrag/);
  assert.match(source, /function movePreview/);
  assert.match(source, /setPointerCapture\(event\.pointerId\)/);
  assert.match(source, /releasePointerCapture\(event\.pointerId\)/);
  assert.match(source, /onPointerDown=\{startPreviewDrag\}/);
  assert.match(source, /onPointerMove=\{movePreview\}/);
  assert.match(source, /left: `\$\{localPreviewPosition\.x\}px`/);
  assert.match(source, /top: `\$\{localPreviewPosition\.y\}px`/);
  assert.match(styles, /\.localMediaDragging/);
  assert.match(styles, /touch-action:\s*none;/);
  assert.match(styles, /cursor:\s*grab;/);
});
