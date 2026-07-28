import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const stylesheetPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminPortalPage.module.css'
);
const appointmentDetailPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminAppointmentDetailPage.tsx'
);
const dashboardPath = path.join(
  process.cwd(),
  'src/features/admin/components/AdminDashboardEnhanced.tsx'
);

function readStylesheet(): string {
  return readFileSync(stylesheetPath, 'utf8');
}

function readAppointmentDetailPage(): string {
  return readFileSync(appointmentDetailPath, 'utf8');
}

function readDashboardPage(): string {
  return readFileSync(dashboardPath, 'utf8');
}

test('single appointment detail uses a left-aligned proportional two-column workspace', () => {
  const stylesheet = readStylesheet();
  const component = readAppointmentDetailPage();

  assert.match(
    stylesheet,
    /\.appointmentDetailWorkspace\s*\{[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*1500px;[\s\S]*?margin:\s*0;/
  );
  assert.match(
    stylesheet,
    /\.appointmentDetailLayout\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(280px,\s*1fr\);/
  );
  assert.doesNotMatch(component, /maxWidth:\s*'980px'/);
});

test('detailMetricsGrid keeps healie snapshot cards in a 2x2 layout by default', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.detailMetricsGrid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);\s*gap:\s*16px;\s*\}/
  );
});

test('detailMetricsGrid stays two columns at the mobile breakpoint', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /@media\s*\(max-width:\s*720px\)\s*\{[\s\S]*?\.detailMetricsGrid[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
  );
});

test('controls section defines row-based toggle styles', () => {
  const stylesheet = readStylesheet();

  assert.match(stylesheet, /\.controlRows\s*\{/);
  assert.match(stylesheet, /\.controlRow\s*\{/);
  assert.match(stylesheet, /\.controlToggle\s*\{/);
  assert.match(stylesheet, /\.controlToggleActive\s*\{/);
});

test('appointment actions use a sticky right rail on desktop and stack responsively', () => {
  const stylesheet = readStylesheet();
  const component = readAppointmentDetailPage();

  assert.match(
    stylesheet,
    /\.appointmentOpsColumn\s*\{[\s\S]*?align-self:\s*start;[\s\S]*?position:\s*sticky;[\s\S]*?top:\s*24px;[\s\S]*?\}/
  );
  assert.match(
    stylesheet,
    /@media\s*\(max-width:\s*1024px\)\s*\{[\s\S]*?\.appointmentDetailLayout[\s\S]*?grid-template-columns:\s*1fr;[\s\S]*?\.appointmentOpsColumn\s*\{[\s\S]*?position:\s*static;/
  );
  assert.match(component, /id="appointment-actions-title">Appointment actions</);
  assert.match(component, />\s*Reschedule\s*</);
  assert.match(component, />\s*Cancel appointment\s*</);
});

test('cancellation case renders as expandable action rows', () => {
  const component = readAppointmentDetailPage();
  const stylesheet = readStylesheet();

  assert.match(component, /styles\.cancellationCaseCard/);
  assert.match(component, /cancellationActionRows/);
  assert.match(component, /expandedCancellationRowId/);
  assert.match(component, /Healie requested cancellation/);
  assert.match(component, /Admin approved cancellation/);
  assert.match(component, /aria-expanded/);
  assert.match(component, /row\.reason \?/);
  assert.doesNotMatch(component, /styles\.cancellationUpdateCard/);
  assert.match(stylesheet, /\.cancellationCaseCard\s*\{/);
  assert.match(stylesheet, /\.cancellationActionList\s*\{/);
  assert.match(stylesheet, /\.cancellationActionRowButton\s*\{/);
});

test('cancellation action rows use balanced compact spacing', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.cancellationActionRowButton,\s*\.cancellationActionRowStatic\s*\{[\s\S]*?padding:\s*14px 16px;/
  );
  assert.match(
    stylesheet,
    /\.cancellationActionRowStatic\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;/
  );
  assert.match(
    stylesheet,
    /\.cancellationActionReason\s*\{[\s\S]*?margin:\s*-2px 16px 14px;[\s\S]*?padding:\s*12px 14px;[\s\S]*?border-left:\s*2px solid rgba\(251,\s*191,\s*36,\s*0\.45\);/
  );
});

test('cancellation next-step copy stays readable on the dark admin surface', () => {
  const stylesheet = readStylesheet();

  assert.match(
    stylesheet,
    /\.cancellationCaseActions\s+\.manualPaymentTitle\s*\{[\s\S]*?color:\s*var\(--admin-text-strong\);/
  );
  assert.match(
    stylesheet,
    /\.cancellationCaseActions\s+\.manualPaymentBody\s*\{[\s\S]*?color:\s*var\(--admin-text-soft\);/
  );
});

test('cancellation refund action uses healie-facing refund copy', () => {
  const component = readAppointmentDetailPage();

  assert.match(component, /Record a refund/);
  assert.match(component, /Refund details/);
  assert.doesNotMatch(component, /Record refund status/);
  assert.doesNotMatch(component, /No refund audit yet/);
});

test('appointment cancellation modal uses concise copy and dedicated styling', () => {
  const component = readAppointmentDetailPage();
  const stylesheet = readStylesheet();

  assert.match(component, /styles\.cancellationModalCard/);
  assert.match(component, /Cancel appointment\?/);
  assert.match(component, /Slot will be released/);
  assert.match(component, /Both participants will be notified/);
  assert.match(component, /Reason for cancellation/);
  assert.match(component, /Why is this appointment being cancelled\?/);
  assert.match(component, /Keep appointment/);
  assert.doesNotMatch(component, /Cancellation request<\/p>/);
  assert.doesNotMatch(component, /reopen the reserved slot/);
  assert.match(stylesheet, /\.cancellationModalCard\s*\{/);
  assert.match(stylesheet, /\.cancellationModalHeader\s*\{/);
  assert.match(stylesheet, /\.cancellationModalIcon\s*\{/);
  assert.match(stylesheet, /\.cancellationAppointmentSummary\s*\{/);
  assert.match(stylesheet, /\.cancellationConsequences\s*\{/);
});

test('appointment reschedule modal uses the shared operational dialog pattern', () => {
  const component = readAppointmentDetailPage();
  const stylesheet = readStylesheet();

  assert.match(component, /styles\.rescheduleModalHeader/);
  assert.match(component, /Choose a new date and time\./);
  assert.match(component, /Current appointment/);
  assert.match(component, /Reason for rescheduling/);
  assert.match(component, /Notify participants/);
  assert.match(component, /Keep current time/);
  assert.doesNotMatch(component, /Schedule adjustment/);
  assert.doesNotMatch(component, /The healer remains assigned/);
  assert.match(stylesheet, /\.rescheduleCurrentSummary\s*\{/);
  assert.match(stylesheet, /\.rescheduleNotificationGrid\s*\{/);
  assert.match(stylesheet, /\.rescheduleModalActions\s*\{/);
});

test('admin overview consultation chart uses the shared interactive chart framework', () => {
  const component = readDashboardPage();

  assert.match(component, /from "recharts"/);
  assert.match(component, /<ResponsiveContainer/);
  assert.match(component, /<LineChart[\s\S]*?data=\{consultationTrend\}/);
  assert.match(component, /<Tooltip/);
  assert.match(component, /activeDot=/);
  assert.doesNotMatch(component, /const consultationChart =/);
});

test('admin dashboard exposes an interactive revenue workspace tab', () => {
  const component = readDashboardPage();

  assert.match(component, /DashboardWorkspaceTabId = "overview" \| "analytics" \| "revenue" \| "system"/);
  assert.match(component, /label: "Revenue"/);
  assert.match(component, /Platform revenue/i);
  assert.match(component, /RevenueTrendChart/);
  assert.match(component, /<LineChart[\s\S]*?data=\{revenueTrend\}/);
  assert.match(component, /<BarChart/);
  assert.match(component, /dataKey="revenue"/);
});
