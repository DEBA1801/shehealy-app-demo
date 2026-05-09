export type DashboardTrendPoint = {
  label: string;
  consultations: number;
};

export type DashboardRevenueTrendPoint = {
  label: string;
  revenue: number;
  payments: number;
};

type TrendGranularity = 'twoHour' | 'day' | 'week' | 'month';

type AppointmentBookingTrendRow = {
  created_at?: string | null;
  starts_at?: string | null;
};

type PaymentRevenueTrendRow = {
  amount_subunits: number;
  captured_at?: string | null;
  created_at?: string | null;
};

function startOfDay(value: Date): Date {
  const next = new Date(value);
  next.setHours(0, 0, 0, 0);
  return next;
}

function formatMonthLabel(dateString: string): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(
    new Date(dateString)
  );
}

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

export function buildAppointmentBookingTrend(
  rows: AppointmentBookingTrendRow[],
  range: { start: Date; end: Date }
): DashboardTrendPoint[] {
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
    if (!row.created_at) {
      continue;
    }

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

export function buildPaymentRevenueTrend(
  rows: PaymentRevenueTrendRow[],
  range: { start: Date; end: Date }
): DashboardRevenueTrendPoint[] {
  const granularity = resolveTrendGranularity(range);
  const buckets: Array<{
    key: string;
    start: Date;
    endExclusive: Date;
    label: string;
  }> = [];
  const totalsByKey = new Map<string, { revenue: number; payments: number }>();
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
    totalsByKey.set(key, { revenue: 0, payments: 0 });
    bucketStart = bucketEndExclusive;
  }

  for (const row of rows) {
    const timestamp = row.captured_at ?? row.created_at;

    if (!timestamp) {
      continue;
    }

    const rowDate = new Date(timestamp);

    if (!Number.isFinite(rowDate.getTime())) {
      continue;
    }

    if (rowDate < range.start || rowDate > range.end) {
      continue;
    }

    const key = resolveRowBucketStart(rowDate, range.start, granularity).toISOString();
    const bucket = totalsByKey.get(key);

    if (!bucket) {
      continue;
    }

    bucket.revenue += row.amount_subunits / 100;
    bucket.payments += 1;
  }

  return buckets.map((bucket) => {
    const total = totalsByKey.get(bucket.key);

    return {
      label: bucket.label,
      revenue: total?.revenue ?? 0,
      payments: total?.payments ?? 0,
    };
  });
}
