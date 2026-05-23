import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { adminPrimaryNavItems } from './adminNav.ts';
import { resolveAdminWorkspaceRoute } from './adminWorkspaceRouting.ts';

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

test('admin primary navigation exposes Payments menu item', () => {
  assert.deepEqual(
    adminPrimaryNavItems.find((item) => item.label === 'Payments'),
    {
      href: '/admin?workspace=payments',
      label: 'Payments',
      icon: 'payments',
    }
  );
});

test('admin workspace routing resolves payments workspace', () => {
  assert.deepEqual(
    resolveAdminWorkspaceRoute({
      pathname: '/admin',
      searchParams: new URLSearchParams('workspace=payments'),
    }),
    { workspace: 'payments', nextPath: '/admin?workspace=payments' }
  );
});

test('admin reset page renders the payments workspace component', () => {
  const source = readSource('src/features/admin/components/AdminResetPage.tsx');

  assert.match(source, /AdminPaymentsPage/);
  assert.match(source, /activeWorkspace === "payments"/);
  assert.match(source, /id="admin-workspace-header-actions"/);
});

test('admin payments page is wired to payout operations', () => {
  const source = readSource('src/features/admin/components/AdminPaymentsPage.tsx');

  assert.match(source, /Earnings/);
  assert.doesNotMatch(source, /Earnings submenu/);
  assert.doesNotMatch(source, />\s*Payouts\s*</);
  assert.doesNotMatch(source, /Failed payments/);
  assert.match(source, /Gross collection/);
  assert.match(source, /Monthly consultations/);
  assert.match(source, /Net payable/);
  assert.match(source, /Last payout/);
  assert.match(source, /Gross earning/);
  assert.match(source, /Net receivables/);
  assert.match(source, /SheHealy charges/);
  assert.match(source, /Create payment order/);
  assert.match(source, /type="month"/);
  assert.match(source, /selectedMonth/);
  assert.match(source, /Mark as paid/);
  assert.match(source, /Cancel payout/);
  assert.match(source, /\/api\/admin\/doctor-payouts/);
  assert.match(source, /\/api\/admin\/doctor-payouts\/monthly/);
  assert.match(source, /getDoctorInitials\(payout\.doctor_name\)/);
  assert.match(source, /<strong>\{payout\.doctor_name\}<\/strong>/);
});

test('admin payments page makes manual payout completion visible after order creation', () => {
  const source = readSource('src/features/admin/components/AdminPaymentsPage.tsx');

  assert.match(source, /setPayoutReviewOpen\(true\)/);
  assert.match(
    source,
    /Payment order created\. Complete the bank transfer, then mark it paid\./
  );
  assert.match(source, /Transfer reference \/ UTR/);
  assert.match(source, /Paid at/);
  assert.match(source, /Confirm bank transfer/);
  assert.match(source, /Mark as paid/);
  assert.match(source, /transferReference\.trim\(\)/);
  assert.match(source, /action:\s*["']mark_paid["']/);
  assert.doesNotMatch(source, />\s*Retry\s*</);
  assert.doesNotMatch(source, /Download Invoice/);
});

test('admin payments page portals refresh into the workspace header with a loading animation', () => {
  const source = readSource('src/features/admin/components/AdminPaymentsPage.tsx');
  const styles = readSource('src/features/admin/components/AdminPortalPage.module.css');

  assert.match(source, /createPortal\(/);
  assert.match(source, /admin-workspace-header-actions/);
  assert.match(source, /headerRefreshButton/);
  assert.match(source, /headerRefreshIconSpinning/);
  assert.match(source, /Refreshing\.\.\./);
  assert.match(styles, /\.headerRefreshButtonBusy/);
  assert.match(styles, /\.headerRefreshIconSpinning/);
  assert.match(styles, /@keyframes adminRefreshSpin/);
});

test('admin payout review drawer carries failure history instead of a separate failed tab', () => {
  const source = readSource('src/features/admin/components/AdminPaymentsPage.tsx');

  assert.match(source, /Payout activity/);
  assert.match(source, /Failure reason/);
  assert.match(source, /Cancelled at/);
  assert.match(source, /Payout cancelled/);
  assert.doesNotMatch(source, /Last retry attempt:/);
  assert.doesNotMatch(source, /Retry status and last attempt for failed or cancelled payout records\./);
});

test('admin payout review drawer closes outside and highlights mark paid action', () => {
  const source = readSource('src/features/admin/components/AdminPaymentsPage.tsx');
  const styles = readSource('src/features/admin/components/AdminPortalPage.module.css');

  assert.match(source, /onMouseDown=\{\(event\) => \{/);
  assert.match(source, /event\.target === event\.currentTarget/);
  assert.match(source, /closePayoutReviewDrawer\(\)/);
  assert.match(source, /styles\.successButton/);
  assert.match(styles, /\.paymentDrawerOverlay\s*\{[\s\S]*?z-index:\s*200;/);
  assert.match(styles, /\.paymentReviewDrawer\s*\{[\s\S]*?width:\s*50vw;/);
  assert.match(styles, /\.successButton\s*\{[\s\S]*?background:\s*linear-gradient/);
});

test('admin monthly payments route requires admin auth and returns monthly earnings', () => {
  const source = readSource('app/api/admin/doctor-payouts/monthly/route.ts');

  assert.match(source, /requireAdminUserFromRequest/);
  assert.match(source, /searchParams\.get\('month'\)/);
  assert.match(source, /listAdminDoctorMonthlyEarnings/);
  assert.match(source, /NextResponse\.json/);
});
