import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const migration = readFileSync(
  join(
    process.cwd(),
    'supabase/migrations/20260727120000_add_admin_invitations.sql'
  ),
  'utf8'
);
const service = readFileSync(
  join(process.cwd(), 'src/features/admin/lib/adminInvitations.ts'),
  'utf8'
);

test('admin invitations are service-role-only and store hashed one-time tokens', () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on table public\.admin_invitations from public, anon, authenticated/);
  assert.match(migration, /token_hash text not null unique/);
  assert.match(migration, /where status = 'pending'/);
  assert.match(service, /createHash\('sha256'\)/);
  assert.match(service, /randomBytes\(32\)/);
  assert.match(service, /ADMIN_INVITATION_ORIGIN = 'https:\/\/shehealy\.com'/);
  assert.doesNotMatch(service, /buildAppUrl/);
  assert.doesNotMatch(migration, /\btoken text\b/);
});

test('admin invitations are expiring, revocable, and accepted with app metadata', () => {
  assert.match(migration, /'pending', 'accepted', 'revoked', 'expired'/);
  assert.match(service, /ADMIN_INVITATION_LIFETIME_HOURS = 48/);
  assert.match(service, /status: 'revoked'/);
  assert.match(service, /app_metadata:\s*\{[\s\S]*role: 'admin'/);
  assert.match(service, /\.eq\('status', 'pending'\)/);
});
