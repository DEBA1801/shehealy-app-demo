import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const toastSource = readFileSync(
  new URL('./toast.ts', import.meta.url),
  'utf8'
);
const doctorProfileSource = readFileSync(
  new URL('../../features/doctor/components/DoctorProfilePage.tsx', import.meta.url),
  'utf8'
);
const doctorAvailabilitySource = readFileSync(
  new URL('../../features/healer/components/DoctorAvailabilityPage.tsx', import.meta.url),
  'utf8'
);

test('shared success toast duration is fixed at five seconds', () => {
  assert.match(
    toastSource,
    /export const SUCCESS_TOAST_AUTO_DISMISS_MS = 5000;/
  );
});

test('doctor profile success toasts use the shared five-second duration', () => {
  assert.match(
    doctorProfileSource,
    /import \{ SUCCESS_TOAST_AUTO_DISMISS_MS \} from ['"]@\/src\/shared\/lib\/toast['"];/
  );
  assert.match(
    doctorProfileSource,
    /const PROFILE_SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
  assert.match(
    doctorProfileSource,
    /const CALENDAR_TOAST_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
});

test('doctor availability success toast uses the shared five-second duration', () => {
  assert.match(
    doctorAvailabilitySource,
    /import \{ SUCCESS_TOAST_AUTO_DISMISS_MS \} from ['"]@\/src\/shared\/lib\/toast['"];/
  );
  assert.match(
    doctorAvailabilitySource,
    /const SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;/
  );
});
