import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('persisted notifications are paginated newest-created first', () => {
  const source = readSource('src/shared/lib/userNotifications.ts');

  assert.match(source, /\.order\('created_at', \{ ascending: false \}\)/);
  assert.match(source, /\.order\('id', \{ ascending: false \}\)/);
  assert.doesNotMatch(source, /\.order\('event_timestamp'/);
});

test('all notification panels use creation time for feed order and display', () => {
  const healiePage = readSource(
    'src/features/healie/components/HealieNotificationsPage.tsx',
  );
  const healerPage = readSource(
    'src/features/healer/components/HealerNotificationsPage.tsx',
  );
  const adminPage = readSource(
    'src/features/admin/components/AdminNotificationsPage.tsx',
  );
  const adminShell = readSource('src/features/admin/components/AdminShell.tsx');

  for (const source of [healiePage, healerPage, adminPage]) {
    assert.match(source, /new Date\(b\.created_at\).*new Date\(a\.created_at\)/);
    assert.match(source, /formatNotificationTimestamp\([\s\S]*notification\.created_at/);
  }

  assert.match(adminShell, /formatNotificationTimestamp\(notification\.created_at\)/);
});

test('notification bell panels order and display notifications by creation time', () => {
  const panelSources = [
    readSource('src/features/healie/components/HealieShell.tsx'),
    readSource('src/features/healer/components/HealerShell.tsx'),
    readSource('src/features/admin/components/AdminShell.tsx'),
    readSource('src/features/healie/components/HealiePortalHeader.tsx'),
  ];

  for (const source of panelSources) {
    assert.match(source, /new Date\(b\.created_at\).*new Date\(a\.created_at\)/);
    assert.match(source, /formatNotificationTimestamp\(notification\.created_at\)/);
  }

  assert.match(panelSources[3] ?? '', /notifications-seen-created-at-v2/);
  assert.match(panelSources[3] ?? '', /notifications-cleared-created-at-v2/);
});
