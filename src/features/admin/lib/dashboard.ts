import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import {
  buildFallbackSystemHealthIssuePage,
  buildPaginatedSystemHealthIssuePageFromRows,
  buildSystemHealthSummary,
  type MonitoringAggregateRow,
} from '@/src/features/admin/lib/systemHealth';
import { parseAdminRosterEmailBlocklist } from '@/src/features/admin/lib/adminPatientRosterFilters';
import { buildAppointmentBookingTrend } from '@/src/features/admin/lib/dashboardAnalytics';
import {
  countDashboardPatientsCreatedInRange,
  filterDashboardPatientProfiles,
  type DashboardPatientProfileLookup,
} from '@/src/features/admin/lib/dashboardPatientMetrics';
import { formatDoctorDisplayName } from '@/src/shared/lib/doctorName';
import { getUserDirectoryEntries } from '@/src/shared/lib/userDirectory';

export type DashboardPeriodType = 'today' | '7days' | '30days' | '90days' | 'custom';

export type DashboardAppointmentStatus =
  | 'payment_pending'
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'payment_failed'
  | 'payment_expired';

export interface DashboardMetrics {
  totalPatients: number;
  totalPatientsChange: number;
  activeDoctors: number;
  activeDoctorsChange: number;
  totalConsultations: number;
  totalConsultationsChange: number;
  revenue: number;
  revenueChange: number;
}

export interface DashboardAppointment {
  id: string;
  doctorName: string;
  patientName: string;
  startsAt: string;
  status: DashboardAppointmentStatus;
}

export interface TopDoctor {
  id: string;
  name: string;
  specialty: string;
  consultations: number;
  rating: number | null;
}

export interface ActivityLog {
  id: string;
  type: 'user' | 'check' | 'payment' | 'alert';
  title: string;
  timestamp: string;
}

export interface DashboardStatusItem {
  label: string;
  value: string;
  detail: string;
}

export interface DashboardChartPoint {
  label: string;
  consultations: number;
}

export type SystemHealthStatus = 'healthy' | 'watch' | 'degraded';

export interface SystemHealthCheck {
  key:
    | 'auth'
    | 'patient_portal'
    | 'doctor_portal'
    | 'admin_portal'
    | 'payments'
    | 'email'
    | 'database';
  label: string;
  status: SystemHealthStatus;
  summary: string;
  detail: string;
  requestCount: number;
  averageLatencyMs: number | null;
  errorRate: number;
  slowRate: number;
  timeoutCount: number;
}

export interface SystemHealthIncident {
  id: string;
  area: SystemHealthCheck['key'];
  status: SystemHealthStatus;
  title: string;
  detail: string;
}

export interface SystemHealthIssueRecord {
  id: string;
  area: SystemHealthCheck['key'];
  label: string;
  status: SystemHealthStatus;
  title: string;
  detail: string;
  occurredAt: string;
}

export interface SystemHealthTrendPoint {
  label: string;
  status: SystemHealthStatus;
  requestCount: number;
  issueCount: number;
}

export interface SystemHealthSummary {
  overallStatus: SystemHealthStatus;
  lastUpdated: string;
  checks: SystemHealthCheck[];
  incidents: SystemHealthIncident[];
  recentIssues: SystemHealthIssueRecord[];
  trend: SystemHealthTrendPoint[];
}

export interface PaginatedSystemHealthIssueResponse {
  page: number;
  limit: number;
  hasMore: boolean;
  issues: SystemHealthIssueRecord[];
}

export interface AdminDashboardData {
  period: DashboardPeriodType;
  generatedAt: string;
  metrics: DashboardMetrics;
  appointments: DashboardAppointment[];
  topDoctors: TopDoctor[];
  activityLog: ActivityLog[];
  statusItems: DashboardStatusItem[];
  consultationTrend: DashboardChartPoint[];
  systemHealth: SystemHealthSummary;
}

async function loadSystemHealthRows(now: Date): Promise<MonitoringAggregateRow[]> {
  const systemHealthWindowStart = new Date(now);
  systemHealthWindowStart.setHours(0, 0, 0, 0);
  systemHealthWindowStart.setDate(systemHealthWindowStart.getDate() - 6);

  const systemHealthResponse = await withTimeout(
    (async () =>
      supabaseServer
        .from('technical_monitoring_hourly')
        .select(
          'route_key, bucket_start, request_count, success_count, client_error_count, server_error_count, timeout_count, slow_count, total_duration_ms, max_duration_ms, updated_at'
        )
        .gte('bucket_start', systemHealthWindowStart.toISOString())
        .order('bucket_start', { ascending: true }))(),
    6000
  ).catch((error) => {
    console.error('Failed to load system health aggregates for the admin dashboard:', error);

    return {
      data: [] as MonitoringAggregateRow[],
      error: null,
    };
  });

  return ((systemHealthResponse.data ?? []) as MonitoringAggregateRow[]) ?? [];
}

const SYSTEM_HEALTH_ISSUE_PAGE_LIMIT = 20;
const DASHBOARD_RECENT_ISSUE_LIMIT = 5;

function normalizeIssuePage(page: number): number {
  if (!Number.isFinite(page) || page < 1) {
    return 1;
  }

  return Math.floor(page);
}

function normalizeIssueLimit(limit: number): number {
  if (!Number.isFinite(limit) || limit < 1) {
    return SYSTEM_HEALTH_ISSUE_PAGE_LIMIT;
  }

  return Math.min(Math.floor(limit), SYSTEM_HEALTH_ISSUE_PAGE_LIMIT);
}

async function loadSystemHealthIssuePage(params?: {
  page?: number;
  limit?: number;
}): Promise<PaginatedSystemHealthIssueResponse> {
  const page = normalizeIssuePage(params?.page ?? 1);
  const limit = normalizeIssueLimit(params?.limit ?? SYSTEM_HEALTH_ISSUE_PAGE_LIMIT);
  const rows = await loadSystemHealthRows(new Date());

  return buildPaginatedSystemHealthIssuePageFromRows({
    rows,
    page,
    limit,
  });
}

type ProfileLookup = {
  id: string;
  full_name: string | null;
};

type DoctorProfileLookup = {
  user_id: string;
  fee_amount: number | null;
  fee_currency: string | null;
  rating_average?: number | null;
  verification_status?: 'pending' | 'verified' | 'rejected' | null;
};

type SpecializationAssignmentLookup = {
  doctor_user_id: string;
  is_primary: boolean | null;
  specialization:
    | {
        name: string;
      }
    | {
        name: string;
      }[]
    | null;
};

type AppointmentLookup = {
  id: string;
  doctor_user_id: string;
  patient_user_id: string;
  starts_at: string;
  status: DashboardAppointmentStatus;
  created_at?: string;
};

type ConsultationLookup = {
  id: string;
  doctor_user_id: string;
  patient_user_id: string;
  created_at: string;
};

type PaymentLookup = {
  id: string;
  patient_user_id: string;
  amount_subunits: number;
  status: string;
  captured_at: string | null;
  created_at: string;
};

type SessionLookup = {
  id: string;
};

type AdminCaseLookup = {
  id: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved';
};

type DoctorCountLookup = {
  user_id: string;
  created_at?: string;
};

function startOfDay(value: Date): Date {
  const next = new Date(value);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(value: Date): Date {
  const next = new Date(value);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function resolveDashboardDateRange(params: {
  period: DashboardPeriodType;
  customDateRange?: {
    start: string;
    end: string;
  };
  now?: Date;
}): { start: Date; end: Date } {
  const now = params.now ?? new Date();

  if (params.period === 'custom' && params.customDateRange) {
    const customStart = new Date(params.customDateRange.start);
    const customEnd = new Date(params.customDateRange.end);

    if (
      Number.isFinite(customStart.getTime()) &&
      Number.isFinite(customEnd.getTime()) &&
      customStart <= customEnd
    ) {
      return {
        start: startOfDay(customStart),
        end: endOfDay(customEnd),
      };
    }
  }

  const start = new Date(now);
  const end = new Date(now);

  switch (params.period) {
    case 'today':
      return {
        start: startOfDay(start),
        end,
      };
    case '7days':
      start.setDate(start.getDate() - 6);
      return {
        start: startOfDay(start),
        end,
      };
    case '30days':
      start.setDate(start.getDate() - 29);
      return {
        start: startOfDay(start),
        end,
      };
    case '90days':
      start.setDate(start.getDate() - 89);
      return {
        start: startOfDay(start),
        end,
      };
    case 'custom':
    default:
      return {
        start: startOfDay(now),
        end,
      };
  }
}

function getPreviousDashboardDateRange(range: { start: Date; end: Date }) {
  const durationMs = Math.max(range.end.getTime() - range.start.getTime(), 0);
  const previousEnd = new Date(range.start.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - durationMs);

  return {
    start: previousStart,
    end: previousEnd,
  };
}

function calculatePercentChange(current: number, previous: number): number {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }

  return ((current - previous) / previous) * 100;
}

function formatMonthLabel(dateString: string): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(
    new Date(dateString)
  );
}

type TrendGranularity = 'twoHour' | 'day' | 'week' | 'month';

function resolveTrendGranularity(range: { start: Date; end: Date }): TrendGranularity {
  const durationMs = Math.max(range.end.getTime() - range.start.getTime(), 0);
  const durationDays = durationMs / (24 * 60 * 60 * 1000);

  if (durationDays <= 1) {
    return 'twoHour';
  }

  if (durationDays <= 14) {
    return 'day';
  }

  if (durationDays <= 62) {
    return 'week';
  }

  return 'month';
}

function formatDayLabel(value: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
  }).format(value);
}

function formatHourLabel(value: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
  }).format(value);
}

function formatWeekLabel(start: Date, end: Date): string {
  return `${formatDayLabel(start)}-${new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
  }).format(end)}`;
}

function getBucketStart(value: Date, granularity: TrendGranularity): Date {
  const next = new Date(value);

  if (granularity === 'twoHour') {
    next.setMinutes(0, 0, 0);
    next.setHours(Math.floor(next.getHours() / 2) * 2, 0, 0, 0);
    return next;
  }

  if (granularity === 'day') {
    return startOfDay(next);
  }

  if (granularity === 'week') {
    return startOfDay(next);
  }

  next.setDate(1);
  next.setHours(0, 0, 0, 0);
  return next;
}

function advanceBucketStart(value: Date, granularity: TrendGranularity): Date {
  const next = new Date(value);

  if (granularity === 'twoHour') {
    next.setHours(next.getHours() + 2);
    return next;
  }

  if (granularity === 'day') {
    next.setDate(next.getDate() + 1);
    return next;
  }

  if (granularity === 'week') {
    next.setDate(next.getDate() + 7);
    return next;
  }

  next.setMonth(next.getMonth() + 1, 1);
  return next;
}

function resolveRowBucketStart(
  value: Date,
  rangeStart: Date,
  granularity: TrendGranularity
): Date {
  if (granularity !== 'week') {
    return getBucketStart(value, granularity);
  }

  const anchor = getBucketStart(rangeStart, granularity);
  const anchoredValue = startOfDay(value);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const dayOffset = Math.floor(
    (anchoredValue.getTime() - anchor.getTime()) / millisecondsPerDay
  );
  const weekOffset = Math.floor(dayOffset / 7);
  const bucketStart = new Date(anchor);

  bucketStart.setDate(anchor.getDate() + weekOffset * 7);
  return bucketStart;
}

function formatTrendBucketLabel(
  bucketStart: Date,
  bucketEndExclusive: Date,
  granularity: TrendGranularity
): string {
  if (granularity === 'twoHour') {
    return formatHourLabel(bucketStart);
  }

  if (granularity === 'day') {
    return formatDayLabel(bucketStart);
  }

  if (granularity === 'week') {
    const inclusiveEnd = new Date(bucketEndExclusive.getTime() - 1);
    return formatWeekLabel(bucketStart, inclusiveEnd);
  }

  return formatMonthLabel(bucketStart.toISOString());
}

function roundRating(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return null;
  }

  return Math.round(value * 10) / 10;
}

function formatAmountInRupees(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  }).format(amount);
}

async function probeDatabaseHealth(): Promise<SystemHealthCheck> {
  const startedAt = Date.now();

  try {
    const { error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('profiles')
          .select('id')
          .limit(1))(),
      3000
    );

    if (error) {
      throw new Error(error.message || 'Failed to query the database.');
    }

    const latencyMs = Date.now() - startedAt;
    const status: SystemHealthStatus = latencyMs >= 4000 ? 'watch' : 'healthy';

    return {
      key: 'database',
      label: 'Database',
      status,
      summary:
        status === 'watch'
          ? 'Database is available, but responding more slowly than normal.'
          : 'Database is available and responding normally.',
      detail:
        status === 'watch'
          ? `Measured from the latest live database probe on this refresh. Latest probe completed in ${latencyMs}ms.`
          : `Measured from the latest live database probe on this refresh. Latest probe completed in ${latencyMs}ms with no query issues detected.`,
      requestCount: 1,
      averageLatencyMs: latencyMs,
      errorRate: 0,
      slowRate: latencyMs >= 4000 ? 1 : 0,
      timeoutCount: 0,
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error && error.message === 'Supabase request timed out.';

    return {
      key: 'database',
      label: 'Database',
      status: 'degraded',
      summary: isTimeout
        ? 'Database health check timed out.'
        : 'Database health check failed.',
      detail: isTimeout
        ? 'Measured from the latest live database probe on this refresh. The database probe did not complete within 3 seconds.'
        : error instanceof Error
          ? `Measured from the latest live database probe on this refresh. ${error.message}`
          : 'Measured from the latest live database probe on this refresh. The database probe failed unexpectedly.',
      requestCount: 1,
      averageLatencyMs: null,
      errorRate: 1,
      slowRate: isTimeout ? 1 : 0,
      timeoutCount: isTimeout ? 1 : 0,
    };
  }
}

export async function getAdminSystemHealthSummary(): Promise<SystemHealthSummary> {
  const now = new Date();
  const [systemHealthRows, databaseHealth, recentIssuePage] = await Promise.all([
    loadSystemHealthRows(now),
    probeDatabaseHealth(),
    loadSystemHealthIssuePage({ page: 1, limit: DASHBOARD_RECENT_ISSUE_LIMIT }),
  ]);

  return buildSystemHealthSummary(
    systemHealthRows,
    now,
    [databaseHealth],
    recentIssuePage.issues
  );
}

export async function getAdminSystemHealthIssuesPage(params?: {
  page?: number;
  limit?: number;
}): Promise<PaginatedSystemHealthIssueResponse> {
  const page = normalizeIssuePage(params?.page ?? 1);
  const limit = normalizeIssueLimit(params?.limit ?? SYSTEM_HEALTH_ISSUE_PAGE_LIMIT);
  const issuePage = await loadSystemHealthIssuePage({ page, limit });

  if (issuePage.issues.length > 0 || page > 1) {
    return issuePage;
  }

  const now = new Date();
  const [systemHealthRows, databaseHealth] = await Promise.all([
    loadSystemHealthRows(now),
    probeDatabaseHealth(),
  ]);

  return buildFallbackSystemHealthIssuePage({
    rows: systemHealthRows,
    now,
    page,
    limit,
    extraChecks: [databaseHealth],
  });
}

function buildConsultationTrend(
  rows: ConsultationLookup[],
  range: { start: Date; end: Date }
): DashboardChartPoint[] {
  const granularity = resolveTrendGranularity(range);
  const buckets: Array<{
    key: string;
    start: Date;
    endExclusive: Date;
    label: string;
  }> = [];
  const countsByKey = new Map<string, number>();
  let bucketStart = getBucketStart(range.start, granularity);
  const rangeEnd = range.end;

  while (bucketStart <= rangeEnd) {
    const bucketEndExclusive = advanceBucketStart(bucketStart, granularity);
    const key = bucketStart.toISOString();

    buckets.push({
      key,
      start: bucketStart,
      endExclusive: bucketEndExclusive,
      label: formatTrendBucketLabel(bucketStart, bucketEndExclusive, granularity),
    });
    countsByKey.set(key, 0);
    bucketStart = bucketEndExclusive;
  }

  for (const row of rows) {
    const rowDate = new Date(row.created_at);

    if (!Number.isFinite(rowDate.getTime())) {
      continue;
    }

    if (rowDate < range.start || rowDate > range.end) {
      continue;
    }

    const key = resolveRowBucketStart(rowDate, range.start, granularity).toISOString();

    if (!countsByKey.has(key)) {
      continue;
    }

    countsByKey.set(key, (countsByKey.get(key) ?? 0) + 1);
  }

  return buckets.map((bucket) => ({
    label: bucket.label,
    consultations: countsByKey.get(bucket.key) ?? 0,
  }));
}

function normalizeSpecializationName(entry: SpecializationAssignmentLookup | undefined): string | null {
  const specialization = entry?.specialization;

  if (!specialization) {
    return null;
  }

  if (Array.isArray(specialization)) {
    return specialization[0]?.name ?? null;
  }

  return specialization.name ?? null;
}

function buildDoctorSpecialty(params: {
  specializationName: string | null;
  profile: DoctorProfileLookup | undefined;
}): string {
  if (params.specializationName) {
    return params.specializationName;
  }

  if (typeof params.profile?.fee_amount === 'number') {
    return `Fee ${formatAmountInRupees(params.profile.fee_amount)}`;
  }

  if (params.profile?.verification_status === 'verified') {
    return 'Verified on SheHealy';
  }

  return 'Doctor on SheHealy';
}

function buildFallbackRevenueFromAppointments(params: {
  appointments: AppointmentLookup[];
  doctorProfiles: Map<string, DoctorProfileLookup>;
}): number {
  return params.appointments.reduce((total, appointment) => {
    const fee = params.doctorProfiles.get(appointment.doctor_user_id)?.fee_amount ?? 0;
    return total + fee;
  }, 0);
}

const DASHBOARD_PATIENT_PROFILE_PAGE_SIZE = 1000;
const DASHBOARD_DOCTOR_ACCOUNT_BATCH_SIZE = 500;

async function loadDashboardPatientAccounts(): Promise<DashboardPatientProfileLookup[]> {
  const rows: DashboardPatientProfileLookup[] = [];
  let from = 0;

  while (true) {
    const to = from + DASHBOARD_PATIENT_PROFILE_PAGE_SIZE - 1;
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('user_directory')
          .select('user_id, created_at')
          .eq('account_type', 'patient')
          .order('created_at', { ascending: false })
          .range(from, to))(),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to load patient accounts.');
    }

    const page = (data ?? []) as DashboardPatientProfileLookup[];
    rows.push(...page);

    if (page.length < DASHBOARD_PATIENT_PROFILE_PAGE_SIZE) {
      return rows;
    }

    from += DASHBOARD_PATIENT_PROFILE_PAGE_SIZE;
  }
}

async function getDashboardDoctorUserIds(userIds: string[]): Promise<Set<string>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueUserIds.length === 0) {
    return new Set();
  }

  const doctorUserIds = new Set<string>();

  for (let index = 0; index < uniqueUserIds.length; index += DASHBOARD_DOCTOR_ACCOUNT_BATCH_SIZE) {
    const batch = uniqueUserIds.slice(index, index + DASHBOARD_DOCTOR_ACCOUNT_BATCH_SIZE);
    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from('doctor_profiles')
          .select('user_id')
          .in('user_id', batch))(),
      8000
    );

    if (error) {
      throw new Error(error.message || 'Failed to load doctor accounts.');
    }

    for (const entry of (data ?? []) as Array<{ user_id: string | null }>) {
      if (entry.user_id) {
        doctorUserIds.add(entry.user_id);
      }
    }
  }

  return doctorUserIds;
}

function buildActivityFeed(params: {
  appointments: AppointmentLookup[];
  consultations: ConsultationLookup[];
  payments: PaymentLookup[];
  recentPatients: DashboardPatientProfileLookup[];
  profilesById: Map<string, ProfileLookup>;
}): ActivityLog[] {
  const activities: ActivityLog[] = [];

  for (const payment of params.payments) {
    const patientName =
      params.profilesById.get(payment.patient_user_id)?.full_name?.trim() ?? 'A patient';
    const amount = payment.amount_subunits / 100;

    activities.push({
      id: `payment-${payment.id}`,
      type: payment.status === 'captured' ? 'payment' : 'alert',
      title:
        payment.status === 'captured'
          ? `${patientName} payment captured for ${formatAmountInRupees(amount)}`
          : `Payment ${payment.status.replace(/_/g, ' ')} for ${patientName}`,
      timestamp: payment.captured_at ?? payment.created_at,
    });
  }

  for (const consultation of params.consultations) {
    const doctorName = formatDoctorDisplayName(
      params.profilesById.get(consultation.doctor_user_id)?.full_name,
      undefined
    );

    activities.push({
      id: `consultation-${consultation.id}`,
      type: 'check',
      title: `${doctorName} completed a consultation note`,
      timestamp: consultation.created_at,
    });
  }

  for (const appointment of params.appointments) {
    const doctorName = formatDoctorDisplayName(
      params.profilesById.get(appointment.doctor_user_id)?.full_name,
      undefined
    );
    const patientName =
      params.profilesById.get(appointment.patient_user_id)?.full_name?.trim() ?? 'A patient';

    activities.push({
      id: `appointment-${appointment.id}`,
      type: appointment.status === 'cancelled' ? 'alert' : 'check',
      title:
        appointment.status === 'cancelled'
          ? `${patientName} appointment with ${doctorName} was cancelled`
          : `${patientName} booked with ${doctorName}`,
      timestamp: appointment.created_at ?? appointment.starts_at,
    });
  }

  for (const patient of params.recentPatients) {
    const patientName =
      params.profilesById.get(patient.user_id)?.full_name?.trim() ?? 'A patient';

    activities.push({
      id: `patient-${patient.user_id}`,
      type: 'user',
      title: `${patientName} joined SheHealy`,
      timestamp: patient.created_at ?? new Date().toISOString(),
    });
  }

  return activities
    .sort(
      (left, right) =>
        new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
    )
    .slice(0, 4);
}

export async function getAdminDashboardData(params: {
  period: DashboardPeriodType;
  customDateRange?: {
    start: string;
    end: string;
  };
}): Promise<AdminDashboardData> {
  const now = new Date();
  const currentRange = resolveDashboardDateRange({
    period: params.period,
    customDateRange: params.customDateRange,
    now,
  });
  const previousRange = getPreviousDashboardDateRange(currentRange);
  const recentSessionCutoff = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const systemHealthPromise = getAdminSystemHealthSummary();

  const [
    patientProfiles,
    doctorTotalResponse,
    doctorCurrentResponse,
    doctorPreviousResponse,
    currentAppointmentsResponse,
    previousAppointmentsResponse,
    upcomingAppointmentsResponse,
    activeSessionsResponse,
    openCasesResponse,
    pendingReviewsResponse,
    recentAppointmentsResponse,
    recentConsultationsResponse,
    recentPaymentsResponse,
  ] = await Promise.all([
    loadDashboardPatientAccounts(),
    supabaseServer
      .from('doctor_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('verification_status', 'verified')
      .eq('is_accepting_patients', true),
    supabaseServer
      .from('doctor_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('verification_status', 'verified')
      .eq('is_accepting_patients', true)
      .gte('created_at', currentRange.start.toISOString())
      .lte('created_at', currentRange.end.toISOString()),
    supabaseServer
      .from('doctor_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('verification_status', 'verified')
      .eq('is_accepting_patients', true)
      .gte('created_at', previousRange.start.toISOString())
      .lte('created_at', previousRange.end.toISOString()),
    supabaseServer
      .from('appointments')
      .select('id, doctor_user_id, patient_user_id, starts_at, status, created_at', {
        count: 'exact',
      })
      .gte('created_at', currentRange.start.toISOString())
      .lte('created_at', currentRange.end.toISOString())
      .order('created_at', { ascending: false })
      .range(0, 4999),
    supabaseServer
      .from('appointments')
      .select('id, doctor_user_id, patient_user_id, starts_at, status, created_at', {
        count: 'exact',
      })
      .gte('created_at', previousRange.start.toISOString())
      .lte('created_at', previousRange.end.toISOString())
      .order('created_at', { ascending: false })
      .range(0, 4999),
    supabaseServer
      .from('appointments')
      .select('id, doctor_user_id, patient_user_id, starts_at, status, created_at')
      .in('status', ['payment_pending', 'requested', 'confirmed'])
      .gte('starts_at', now.toISOString())
      .order('starts_at', { ascending: true })
      .limit(5),
    supabaseServer
      .from('sessions')
      .select('id')
      .eq('status', 'active')
      .gte('updated_at', recentSessionCutoff),
    supabaseServer
      .from('admin_cases')
      .select('id, priority, status')
      .in('status', ['open', 'in_progress']),
    supabaseServer
      .from('doctor_profiles')
      .select('user_id')
      .eq('verification_status', 'pending'),
    supabaseServer
      .from('appointments')
      .select('id, doctor_user_id, patient_user_id, starts_at, status, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
    supabaseServer
      .from('doctor_consultation_notes')
      .select('id, doctor_user_id, patient_user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
    supabaseServer
      .from('appointment_payments')
      .select('id, patient_user_id, amount_subunits, status, captured_at, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const errors = [
    doctorTotalResponse.error,
    doctorCurrentResponse.error,
    doctorPreviousResponse.error,
    currentAppointmentsResponse.error,
    previousAppointmentsResponse.error,
    upcomingAppointmentsResponse.error,
    activeSessionsResponse.error,
    openCasesResponse.error,
    pendingReviewsResponse.error,
    recentAppointmentsResponse.error,
    recentConsultationsResponse.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0]?.message || 'Failed to load the admin dashboard.');
  }

  const currentAppointments = (currentAppointmentsResponse.data ?? []) as AppointmentLookup[];
  const previousAppointments = (previousAppointmentsResponse.data ?? []) as AppointmentLookup[];
  const upcomingAppointments = (upcomingAppointmentsResponse.data ?? []) as AppointmentLookup[];
  const activeSessions = (activeSessionsResponse.data ?? []) as SessionLookup[];
  const openCases = (openCasesResponse.data ?? []) as AdminCaseLookup[];
  const recentAppointments = (recentAppointmentsResponse.data ?? []) as AppointmentLookup[];
  const recentConsultations =
    (recentConsultationsResponse.data ?? []) as ConsultationLookup[];
  const patientProfileIds = patientProfiles.map((profile) => profile.user_id);
  const [patientDirectory, doctorUserIdsForPatientProfiles] = await Promise.all([
    getUserDirectoryEntries(patientProfileIds),
    getDashboardDoctorUserIds(patientProfileIds),
  ]);
  const filteredPatients = filterDashboardPatientProfiles({
    patients: patientProfiles,
    userDirectory: patientDirectory,
    doctorUserIds: doctorUserIdsForPatientProfiles,
    adminEmails: parseAdminRosterEmailBlocklist(process.env.SHEHEALY_ADMIN_EMAILS),
  });
  const recentPatients = filteredPatients.slice(0, 5);
  const currentPatientCount = countDashboardPatientsCreatedInRange(
    filteredPatients,
    currentRange
  );
  const previousPatientCount = countDashboardPatientsCreatedInRange(
    filteredPatients,
    previousRange
  );

  const doctorIds = new Set<string>();
  const patientIds = new Set<string>();

  for (const appointment of [
    ...currentAppointments,
    ...previousAppointments,
    ...upcomingAppointments,
    ...recentAppointments,
  ]) {
    doctorIds.add(appointment.doctor_user_id);
    patientIds.add(appointment.patient_user_id);
  }

  for (const consultation of recentConsultations) {
    doctorIds.add(consultation.doctor_user_id);
    patientIds.add(consultation.patient_user_id);
  }

  for (const patient of recentPatients) {
    patientIds.add(patient.user_id);
  }

  let paymentRows: PaymentLookup[] = [];
  let currentPeriodPaymentRows: PaymentLookup[] = [];
  let previousPeriodPaymentRows: PaymentLookup[] = [];

  if (!recentPaymentsResponse.error) {
    paymentRows = (recentPaymentsResponse.data ?? []) as PaymentLookup[];
  }

  const [currentPaymentsResponse, previousPaymentsResponse] = await Promise.all([
    supabaseServer
      .from('appointment_payments')
      .select('id, patient_user_id, amount_subunits, status, captured_at, created_at')
      .gte('created_at', currentRange.start.toISOString())
      .lte('created_at', currentRange.end.toISOString())
      .range(0, 4999),
    supabaseServer
      .from('appointment_payments')
      .select('id, patient_user_id, amount_subunits, status, captured_at, created_at')
      .gte('created_at', previousRange.start.toISOString())
      .lte('created_at', previousRange.end.toISOString())
      .range(0, 4999),
  ]);

  const paymentErrors = [currentPaymentsResponse.error, previousPaymentsResponse.error].filter(Boolean);

  let doctorProfilesById = new Map<string, DoctorProfileLookup>();
  let profilesById = new Map<string, ProfileLookup>();
  let specializationByDoctorId = new Map<string, string>();

  const doctorIdsArray = Array.from(doctorIds);
  const profileIds = Array.from(new Set([...doctorIds, ...patientIds]));

  if (doctorIdsArray.length > 0 || profileIds.length > 0) {
    const [doctorProfilesResponse, profilesResponse, specializationsResponse] = await Promise.all([
      doctorIdsArray.length > 0
        ? supabaseServer
            .from('doctor_profiles')
            .select(
              'user_id, fee_amount, fee_currency, rating_average, verification_status'
            )
            .in('user_id', doctorIdsArray)
        : Promise.resolve({ data: [], error: null }),
      profileIds.length > 0
        ? supabaseServer.from('profiles').select('id, full_name').in('id', profileIds)
        : Promise.resolve({ data: [], error: null }),
      doctorIdsArray.length > 0
        ? supabaseServer
            .from('doctor_specialization_assignments')
            .select(
              'doctor_user_id, is_primary, specialization:medical_specializations(name)'
            )
            .in('doctor_user_id', doctorIdsArray)
            .order('is_primary', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (doctorProfilesResponse.error) {
      throw new Error(
        doctorProfilesResponse.error.message || 'Failed to load doctor profiles.'
      );
    }

    if (profilesResponse.error) {
      throw new Error(profilesResponse.error.message || 'Failed to load profiles.');
    }

    if (specializationsResponse.error) {
      throw new Error(
        specializationsResponse.error.message || 'Failed to load doctor specializations.'
      );
    }

    doctorProfilesById = new Map(
      ((doctorProfilesResponse.data ?? []) as DoctorProfileLookup[]).map((entry) => [
        entry.user_id,
        entry,
      ])
    );

    profilesById = new Map(
      ((profilesResponse.data ?? []) as ProfileLookup[]).map((entry) => [entry.id, entry])
    );

    const specializationAssignments =
      (specializationsResponse.data ?? []) as SpecializationAssignmentLookup[];

    for (const assignment of specializationAssignments) {
      if (specializationByDoctorId.has(assignment.doctor_user_id)) {
        continue;
      }

      const specializationName = normalizeSpecializationName(assignment);

      if (specializationName) {
        specializationByDoctorId.set(assignment.doctor_user_id, specializationName);
      }
    }
  }

  if (paymentErrors.length === 0) {
    currentPeriodPaymentRows = (currentPaymentsResponse.data ?? []) as PaymentLookup[];
    previousPeriodPaymentRows = (previousPaymentsResponse.data ?? []) as PaymentLookup[];
  }

  const currentConsultationCount = currentAppointmentsResponse.count ?? currentAppointments.length;
  const previousConsultationCount = previousAppointmentsResponse.count ?? previousAppointments.length;
  const currentRevenue =
    paymentErrors.length === 0
      ? currentPeriodPaymentRows
          .filter((payment) => payment.status === 'captured')
          .reduce((total, payment) => total + payment.amount_subunits / 100, 0)
      : buildFallbackRevenueFromAppointments({
          appointments: currentAppointments,
          doctorProfiles: doctorProfilesById,
        });
  const previousRevenue =
    paymentErrors.length === 0
      ? previousPeriodPaymentRows
          .filter((payment) => payment.status === 'captured')
          .reduce((total, payment) => total + payment.amount_subunits / 100, 0)
      : buildFallbackRevenueFromAppointments({
          appointments: previousAppointments,
          doctorProfiles: doctorProfilesById,
        });

  const consultationCountsByDoctorId = new Map<string, number>();

  for (const appointment of currentAppointments) {
    consultationCountsByDoctorId.set(
      appointment.doctor_user_id,
      (consultationCountsByDoctorId.get(appointment.doctor_user_id) ?? 0) + 1
    );
  }

  const topDoctors = Array.from(consultationCountsByDoctorId.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([doctorUserId, consultations]) => {
      const profile = doctorProfilesById.get(doctorUserId);

      return {
        id: doctorUserId,
        name: formatDoctorDisplayName(
          profilesById.get(doctorUserId)?.full_name,
          undefined
        ),
        specialty: buildDoctorSpecialty({
          specializationName: specializationByDoctorId.get(doctorUserId) ?? null,
          profile,
        }),
        consultations,
        rating: roundRating(profile?.rating_average),
      } satisfies TopDoctor;
    });

  const pendingReviewCount = (pendingReviewsResponse.data ?? []).length;
  const urgentCases = openCases.filter((entry) => entry.priority === 'urgent').length;
  const currentCapturedPayments = currentPeriodPaymentRows.filter(
    (payment) => payment.status === 'captured'
  ).length;
  const currentPaymentCaptureRate =
    paymentErrors.length === 0 && currentPeriodPaymentRows.length > 0
      ? Math.round((currentCapturedPayments / currentPeriodPaymentRows.length) * 100)
      : null;
  const systemHealth = await systemHealthPromise;

  return {
    period: params.period,
    generatedAt: now.toISOString(),
    metrics: {
      totalPatients: filteredPatients.length,
      totalPatientsChange: calculatePercentChange(
        currentPatientCount,
        previousPatientCount
      ),
      activeDoctors: doctorTotalResponse.count ?? 0,
      activeDoctorsChange: calculatePercentChange(
        doctorCurrentResponse.count ?? 0,
        doctorPreviousResponse.count ?? 0
      ),
      totalConsultations: currentConsultationCount,
      totalConsultationsChange: calculatePercentChange(
        currentConsultationCount,
        previousConsultationCount
      ),
      revenue: currentRevenue,
      revenueChange: calculatePercentChange(currentRevenue, previousRevenue),
    },
    appointments: upcomingAppointments.map((appointment) => ({
      id: appointment.id,
      doctorName: formatDoctorDisplayName(
        profilesById.get(appointment.doctor_user_id)?.full_name,
        undefined
      ),
      patientName:
        profilesById.get(appointment.patient_user_id)?.full_name?.trim() ??
        'Patient pending profile',
      startsAt: appointment.starts_at,
      status: appointment.status,
    })),
    topDoctors,
    activityLog: buildActivityFeed({
      appointments: recentAppointments,
      consultations: recentConsultations,
      payments: paymentRows,
      recentPatients,
      profilesById,
    }),
    statusItems: [
      {
        label: 'Live sessions',
        value: activeSessions.length.toLocaleString('en-IN'),
        detail: 'Active in the last 30 minutes',
      },
      {
        label: 'Open admin cases',
        value: openCases.length.toLocaleString('en-IN'),
        detail:
          urgentCases > 0
            ? `${urgentCases} urgent cases need attention`
            : 'Queue is under control',
      },
      {
        label: 'Pending reviews',
        value: pendingReviewCount.toLocaleString('en-IN'),
        detail: 'Doctor profiles awaiting admin review',
      },
      {
        label: 'Payment capture',
        value:
          currentPaymentCaptureRate === null
            ? 'No data'
            : `${currentPaymentCaptureRate}%`,
        detail:
          paymentErrors.length === 0
            ? `${currentCapturedPayments} captured this period`
            : 'Calculated from appointments',
      },
    ],
    consultationTrend: buildAppointmentBookingTrend(currentAppointments, currentRange),
    systemHealth,
  };
}
