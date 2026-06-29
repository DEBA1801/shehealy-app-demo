import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();

function readRoute(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8');
}

test('appointments POST route requires authenticated user', () => {
  const source = readRoute('app/api/healie/appointments/route.ts');

  assert.match(source, /requireAuthenticatedUserFromRequest/);
});

test('appointments POST route accepts booking intake snapshots instead of redirecting to profile completion', () => {
  const source = readRoute('app/api/healie/appointments/route.ts');

  assert.match(source, /booking_intake/);
  assert.match(source, /personal_snapshot/);
  assert.match(source, /getBookingIntakeValidationErrors/);
  assert.doesNotMatch(source, /consultation_profile_incomplete/);
});

test('appointments POST route creates appointment using createAppointment helper', () => {
  const source = readRoute('app/api/healie/appointments/route.ts');

  assert.match(source, /createAppointment\(\{/);
  assert.match(source, /bookingIntake/);
  assert.match(source, /personalSnapshot:/);
});
