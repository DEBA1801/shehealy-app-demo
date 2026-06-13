import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const toastSource = readFileSync(
  new URL('./toast.ts', import.meta.url),
  'utf8'
);
const healerProfileSource = readFileSync(
  new URL('../../features/healer/components/HealerProfilePage.tsx', import.meta.url),
  'utf8'
);
const healerAvailabilitySource = readFileSync(
  new URL('../../features/healer/components/HealerAvailabilityPage.tsx', import.meta.url),
  'utf8'
);

test('shared success toast duration is fixed at five seconds', () => {
  assert.match(
    toastSource,
    /export const SUCCESS_TOAST_AUTO_DISMISS_MS = 5000;/
  );
});

test('healer profile success toasts use the shared five-second duration', () => {
  assert.match(
    healerProfileSource,
    /import \{ SUCCESS_TOAST_AUTO_DISMISS_MS \} from ['"]@\/src\/shared\/lib\/toast['"];/
  );
  assert.match(
    healerProfileSource,
    /const PROFILE_SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
  assert.match(
    healerProfileSource,
    /const CALENDAR_TOAST_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
});

test('healer availability success toast uses the shared five-second duration', () => {
  assert.match(
    healerAvailabilitySource,
    /import \{ SUCCESS_TOAST_AUTO_DISMISS_MS \} from ['"]@\/src\/shared\/lib\/toast['"];/
  );
  assert.match(
    healerAvailabilitySource,
    /const SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
});
