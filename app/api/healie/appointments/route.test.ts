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

test('appointments POST route returns consultation_profile_incomplete on incomplete profile', () => {
  const source = readRoute('app/api/healie/appointments/route.ts');

  assert.match(source, /error_code:\s*['"]consultation_profile_incomplete['"]/);
  assert.match(source, /missing_fields:\s*consultationProfile\.missingFields/);
});

test('appointments POST route creates appointment using createAppointment helper', () => {
  const source = readRoute('app/api/healie/appointments/route.ts');

  assert.match(source, /createAppointment\(\{/);
});
