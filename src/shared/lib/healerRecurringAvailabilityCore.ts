import { supabaseServer } from '@/lib/supabase-server';
import { withTimeout } from '@/lib/withTimeout';
import type { HealerConsultationMode } from '@/src/features/healer/lib/healerConsultationModes';
import { BOOKABLE_SLOT_WINDOW_DAYS } from '@/src/shared/lib/healerSlotWindow';

export const RECURRING_AVAILABILITY_HORIZON_DAYS = BOOKABLE_SLOT_WINDOW_DAYS;
export const DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE = 'Asia/Kolkata';
export const DEFAULT_RECURRING_SLOT_DURATION_MINUTES = 60;

export type HealerRecurringAvailabilityRule = {
  id: string;
  healer_user_id: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  mode: HealerConsultationMode;
  location_label: string | null;
  meeting_provider: string | null;
  timezone: string;
  is_active: boolean;
  generated_until: string | null;
  created_at: string;
  updated_at: string;
};

type AvailabilitySlotLookup = {
  id: string;
  healer_user_id: string;
  starts_at: string;
  ends_at: string;
  status: string | null;
};

type RecurringSlotCandidate = {
  healer_user_id: string;
  starts_at: string;
  ends_at: string;
  mode: HealerConsultationMode;
  status: 'available';
  location_label: string | null;
  meeting_provider: string | null;
  recurring_rule_id: string;
  metadata: {
    generated_from_recurring_rule: true;
  };
};

const RULE_SELECT =
  'id, healer_user_id:healer_user_id, weekdays, start_time, end_time, slot_duration_minutes, mode, location_label, meeting_provider, timezone, is_active, generated_until, created_at, updated_at';

const ZONED_DATE_TIME_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getZonedDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = ZONED_DATE_TIME_FORMATTERS.get(timeZone);

  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  ZONED_DATE_TIME_FORMATTERS.set(timeZone, formatter);
  return formatter;
}

function getZonedParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = getZonedDateTimeFormatter(timeZone).formatToParts(date);
  const lookup = new Map(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(lookup.get('year')),
    month: Number(lookup.get('month')),
    day: Number(lookup.get('day')),
    hour: Number(lookup.get('hour')),
    minute: Number(lookup.get('minute')),
    second: Number(lookup.get('second')),
  };
}

function getLocalTimestampForZone(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);

  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
}

function zonedLocalDateTimeToIso(
  dateKey: string,
  timeValue: string,
  timeZone: string
): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour = 0, minute = 0, second = 0] = timeValue.split(':').map(Number);
  const targetLocalTimestamp = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = targetLocalTimestamp;

  for (let index = 0; index < 3; index += 1) {
    const localTimestampForGuess = getLocalTimestampForZone(new Date(guess), timeZone);
    const offset = targetLocalTimestamp - localTimestampForGuess;

    if (offset === 0) {
      break;
    }

    guess += offset;
  }

  return new Date(guess).toISOString();
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  return formatDateKey(parts.year, parts.month, parts.day);
}

function getWeekdayFromDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + days));

  return formatDateKey(
    nextDate.getUTCFullYear(),
    nextDate.getUTCMonth() + 1,
    nextDate.getUTCDate()
  );
}

function parseTimeToMinutes(value: string): number | null {
  const [hours, minutes] = value.split(':').map(Number);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  return hours * 60 + minutes;
}

function formatMinutesAsTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
}

function isOverlapping(
  left: Pick<AvailabilitySlotLookup, 'starts_at' | 'ends_at'>,
  right: Pick<RecurringSlotCandidate, 'starts_at' | 'ends_at'>
): boolean {
  return Date.parse(left.starts_at) < Date.parse(right.ends_at)
    && Date.parse(left.ends_at) > Date.parse(right.starts_at);
}

function buildCandidatesForRule(
  rule: HealerRecurringAvailabilityRule,
  now: Date,
  horizonDays: number
): RecurringSlotCandidate[] {
  if (!rule.is_active) {
    return [];
  }

  const timeZone = rule.timezone || DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE;
  const startMinutes = parseTimeToMinutes(rule.start_time);
  const endMinutes = parseTimeToMinutes(rule.end_time);
  const slotDurationMinutes =
    rule.slot_duration_minutes || DEFAULT_RECURRING_SLOT_DURATION_MINUTES;

  if (
    startMinutes === null ||
    endMinutes === null ||
    endMinutes <= startMinutes ||
    slotDurationMinutes <= 0
  ) {
    return [];
  }

  const weekdaySet = new Set(rule.weekdays);
  const startDateKey = getDateKeyInTimeZone(now, timeZone);
  const nowMs = now.getTime();
  const candidates: RecurringSlotCandidate[] = [];

  for (let dayOffset = 0; dayOffset < horizonDays; dayOffset += 1) {
    const dateKey = addDaysToDateKey(startDateKey, dayOffset);

    if (!weekdaySet.has(getWeekdayFromDateKey(dateKey))) {
      continue;
    }

    for (
      let slotStartMinutes = startMinutes;
      slotStartMinutes + slotDurationMinutes <= endMinutes;
      slotStartMinutes += slotDurationMinutes
    ) {
      const startsAt = zonedLocalDateTimeToIso(
        dateKey,
        formatMinutesAsTime(slotStartMinutes),
        timeZone
      );

      if (Date.parse(startsAt) < nowMs) {
        continue;
      }

      candidates.push({
        healer_user_id: rule.healer_user_id,
        starts_at: startsAt,
        ends_at: zonedLocalDateTimeToIso(
          dateKey,
          formatMinutesAsTime(slotStartMinutes + slotDurationMinutes),
          timeZone
        ),
        mode: rule.mode,
        status: 'available',
        location_label: rule.location_label?.trim() || 'Online via SheHealy',
        meeting_provider: rule.meeting_provider?.trim() || null,
        recurring_rule_id: rule.id,
        metadata: {
          generated_from_recurring_rule: true,
        },
      });
    }
  }

  return candidates;
}

export async function getHealerRecurringAvailabilityRule(
  healerUserId: string
): Promise<HealerRecurringAvailabilityRule | null> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_recurring_availability_rules')
        .select(RULE_SELECT)
        .eq('healer_user_id', healerUserId)
        .maybeSingle<HealerRecurringAvailabilityRule>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to load recurring availability.');
  }

  return data ?? null;
}

export async function upsertHealerRecurringAvailabilityRule(params: {
  healerUserId: string;
  weekdays: number[];
  startTime: string;
  endTime: string;
  mode: HealerConsultationMode;
  locationLabel?: string | null;
  meetingProvider?: string | null;
  timeZone?: string | null;
  isActive?: boolean;
}): Promise<HealerRecurringAvailabilityRule> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_recurring_availability_rules')
        .upsert(
          {
            healer_user_id: params.healerUserId,
            weekdays: params.weekdays,
            start_time: params.startTime,
            end_time: params.endTime,
            slot_duration_minutes: DEFAULT_RECURRING_SLOT_DURATION_MINUTES,
            mode: params.mode,
            location_label: params.locationLabel?.trim() || 'Online via SheHealy',
            meeting_provider: params.meetingProvider?.trim() || null,
            timezone:
              params.timeZone?.trim() || DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE,
            is_active: params.isActive ?? true,
            generated_until: null,
          },
          {
            onConflict: 'healer_user_id',
          }
        )
        .select(RULE_SELECT)
        .single<HealerRecurringAvailabilityRule>())(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to save recurring availability.');
  }

  await deleteFutureGeneratedAvailableSlots(params.healerUserId);
  await ensureRecurringAvailabilitySlots([params.healerUserId]);

  return data;
}

async function deleteFutureGeneratedAvailableSlots(healerUserId: string): Promise<void> {
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .delete()
        .eq('healer_user_id', healerUserId)
        .eq('status', 'available')
        .not('recurring_rule_id', 'is', null)
        .gte('starts_at', new Date().toISOString()))(),
    8000
  );

  if (error) {
    throw new Error(
      error.message || 'Failed to refresh generated availability slots.'
    );
  }
}

export async function ensureRecurringAvailabilitySlots(
  healerUserIds: string[],
  options?: {
    horizonDays?: number;
  }
): Promise<void> {
  const uniqueHealerUserIds = [...new Set(healerUserIds)].filter(Boolean);

  if (uniqueHealerUserIds.length === 0) {
    return;
  }

  const now = new Date();
  const horizonDays = options?.horizonDays ?? RECURRING_AVAILABILITY_HORIZON_DAYS;
  const { data: rulesData, error: rulesError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_recurring_availability_rules')
        .select(RULE_SELECT)
        .in('healer_user_id', uniqueHealerUserIds)
        .eq('is_active', true))(),
    8000
  );

  if (rulesError) {
    throw new Error(
      rulesError.message || 'Failed to load recurring availability rules.'
    );
  }

  const rules = (rulesData ?? []) as HealerRecurringAvailabilityRule[];

  if (rules.length === 0) {
    return;
  }

  const minimumFreshUntil = now.getTime()
    + Math.max(horizonDays - 7, 1) * 24 * 60 * 60 * 1000;
  const rulesNeedingGeneration = rules.filter((rule) => {
    if (!rule.generated_until) {
      return true;
    }

    const generatedUntil = Date.parse(rule.generated_until);
    return Number.isNaN(generatedUntil) || generatedUntil < minimumFreshUntil;
  });

  if (rulesNeedingGeneration.length === 0) {
    return;
  }

  const healerUserIdsNeedingGeneration = rulesNeedingGeneration.map(
    (rule) => rule.healer_user_id
  );
  const candidates = rulesNeedingGeneration.flatMap((rule) =>
    buildCandidatesForRule(rule, now, horizonDays)
  );

  if (candidates.length === 0) {
    return;
  }

  const earliestStart = candidates.reduce((earliest, candidate) =>
    candidate.starts_at < earliest ? candidate.starts_at : earliest,
  candidates[0].starts_at);
  const latestEnd = candidates.reduce((latest, candidate) =>
    candidate.ends_at > latest ? candidate.ends_at : latest,
  candidates[0].ends_at);

  const { error: deleteCancelledError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .delete()
        .in('healer_user_id', healerUserIdsNeedingGeneration)
        .eq('status', 'cancelled')
        .lt('starts_at', latestEnd)
        .gt('ends_at', earliestStart))(),
    8000
  );

  if (deleteCancelledError) {
    throw new Error(
      deleteCancelledError.message || 'Failed to clear cancelled availability slots.'
    );
  }

  const { data: existingData, error: existingError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .select('id, healer_user_id:healer_user_id, starts_at, ends_at, status')
        .in('healer_user_id', healerUserIdsNeedingGeneration)
        .neq('status', 'cancelled')
        .lt('starts_at', latestEnd)
        .gt('ends_at', earliestStart)
        .order('starts_at', { ascending: true }))(),
    8000
  );

  if (existingError) {
    throw new Error(
      existingError.message || 'Failed to inspect existing availability slots.'
    );
  }

  const existingByHealerId = new Map<string, AvailabilitySlotLookup[]>();

  for (const slot of (existingData ?? []) as AvailabilitySlotLookup[]) {
    const current = existingByHealerId.get(slot.healer_user_id) ?? [];
    current.push(slot);
    existingByHealerId.set(slot.healer_user_id, current);
  }

  const insertPayload = candidates.filter((candidate) => {
    const existingSlots = existingByHealerId.get(candidate.healer_user_id) ?? [];
    return !existingSlots.some((slot) => isOverlapping(slot, candidate));
  }).map(({ healer_user_id: healerUserId, ...candidate }) => ({
    ...candidate,
    healer_user_id: healerUserId,
  }));

  if (insertPayload.length === 0) {
    await updateRuleGeneratedUntil(rulesNeedingGeneration, latestEnd);
    return;
  }

  const { error: insertError } = await withTimeout(
    (async () =>
      supabaseServer
        .from('healer_availability_slots')
        .insert(insertPayload))(),
    8000
  );

  if (insertError) {
    throw new Error(
      insertError.message || 'Failed to generate recurring availability slots.'
    );
  }

  await updateRuleGeneratedUntil(rulesNeedingGeneration, latestEnd);
}

async function updateRuleGeneratedUntil(
  rules: HealerRecurringAvailabilityRule[],
  generatedUntil: string
): Promise<void> {
  await Promise.all(
    rules.map(async (rule) => {
      const { error } = await withTimeout(
        (async () =>
          supabaseServer
            .from('healer_recurring_availability_rules')
            .update({ generated_until: generatedUntil })
            .eq('id', rule.id))(),
        8000
      );

      if (error) {
        throw new Error(
          error.message || 'Failed to update recurring availability horizon.'
        );
      }
    })
  );
}
