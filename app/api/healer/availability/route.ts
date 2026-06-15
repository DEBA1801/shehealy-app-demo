import { NextRequest, NextResponse } from 'next/server';

import { HealerAuthError, requireAuthenticatedHealerFromRequest } from '@/src/features/healer/lib/healerAuth';
import {
  createHealerAvailabilitySlot,
  getHealerAvailabilityPageData,
  listHealerAvailabilitySlots,
  saveHealerRecurringAvailabilityRule,
  type HealerAvailabilitySlot,
  type HealerRecurringAvailabilityRule,
} from '@/src/features/healer/lib/healerPortal';
import type { HealerConsultationMode } from '@/src/shared/lib/healers';

type HealerAvailabilityResponse =
  | { slots: HealerAvailabilitySlot[]; recurring_rule: HealerRecurringAvailabilityRule | null }
  | { slot: HealerAvailabilitySlot }
  | { recurring_rule: HealerRecurringAvailabilityRule; slots: HealerAvailabilitySlot[] }
  | { error: string };

const VALID_MODES: HealerConsultationMode[] = ['chat', 'voice', 'video', 'in_person'];
const VALID_WEEKDAYS = new Set([0, 1, 2, 3, 4, 5, 6]);

function isValidTimeValue(value: unknown): value is string {
  return typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value);
}

function normalizeTimeValue(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

function getTimeMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function isValidTimeRangeValue(value: string): boolean {
  const [hours, minutes, seconds = 0] = value.split(':').map(Number);

  return (
    Number.isInteger(hours) &&
    Number.isInteger(minutes) &&
    Number.isInteger(seconds) &&
    hours >= 0 &&
    hours <= 23 &&
    minutes >= 0 &&
    minutes <= 59 &&
    seconds >= 0 &&
    seconds <= 59
  );
}

function normalizeTimeZone(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }

  const timeZone = value.trim();

  try {
    new Intl.DateTimeFormat('en-IN', { timeZone });
    return timeZone;
  } catch {
    return null;
  }
}

function normalizeWeekdays(value: unknown): number[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const normalized = [...new Set(value)]
    .filter((entry): entry is number => Number.isInteger(entry) && VALID_WEEKDAYS.has(entry))
    .sort((left, right) => left - right);

  return normalized.length > 0 ? normalized : null;
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<HealerAvailabilityResponse>> {
  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const { slots, recurring_rule } = await getHealerAvailabilityPageData(
      user.id,
    );

    return NextResponse.json(
      { slots, recurring_rule },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Unexpected error while loading healer availability:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest
): Promise<NextResponse<HealerAvailabilityResponse>> {
  let body: {
    weekdays?: unknown;
    start_time?: unknown;
    end_time?: unknown;
    mode?: unknown;
    location_label?: unknown;
    meeting_provider?: unknown;
    timezone?: unknown;
    is_active?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const weekdays = normalizeWeekdays(body.weekdays);

  if (!weekdays) {
    return NextResponse.json({ error: 'Please select at least one weekday.' }, { status: 400 });
  }

  if (!isValidTimeValue(body.start_time) || !isValidTimeValue(body.end_time)) {
    return NextResponse.json(
      { error: 'Please select a valid start and end time.' },
      { status: 400 }
    );
  }

  const startTime = normalizeTimeValue(body.start_time);
  const endTime = normalizeTimeValue(body.end_time);

  if (
    !isValidTimeRangeValue(startTime) ||
    !isValidTimeRangeValue(endTime) ||
    getTimeMinutes(startTime) >= getTimeMinutes(endTime)
  ) {
    return NextResponse.json(
      { error: 'Please choose an end time that is after the start time.' },
      { status: 400 }
    );
  }

  if (typeof body.mode !== 'string' || !VALID_MODES.includes(body.mode as HealerConsultationMode)) {
    return NextResponse.json({ error: 'Please select a valid consultation mode.' }, { status: 400 });
  }

  const timeZone = normalizeTimeZone(body.timezone);

  if (typeof body.timezone === 'string' && body.timezone.trim().length > 0 && !timeZone) {
    return NextResponse.json({ error: 'Please select a valid timezone.' }, { status: 400 });
  }


  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const recurringRule = await saveHealerRecurringAvailabilityRule({
      healerUserId: user.id,
      weekdays,
      startTime,
      endTime,
      mode: body.mode as HealerConsultationMode,
      locationLabel: typeof body.location_label === 'string' ? body.location_label : null,
      meetingProvider: typeof body.meeting_provider === 'string' ? body.meeting_provider : null,
      timeZone,
      isActive: typeof body.is_active === 'boolean' ? body.is_active : true,
    });
    const slots = await listHealerAvailabilitySlots(user.id);

    return NextResponse.json({ recurring_rule: recurringRule, slots }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving recurring healer availability:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<HealerAvailabilityResponse>> {
  let body: {
    starts_at?: unknown;
    ends_at?: unknown;
    mode?: unknown;
    status?: unknown;
    location_label?: unknown;
    meeting_provider?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (typeof body.starts_at !== 'string' || typeof body.ends_at !== 'string') {
    return NextResponse.json(
      { error: 'Please specify both a start date/time and an end date/time.' },
      { status: 400 }
    );
  }

  if (typeof body.mode !== 'string' || !VALID_MODES.includes(body.mode as HealerConsultationMode)) {
    return NextResponse.json({ error: 'Please select a valid consultation mode.' }, { status: 400 });
  }

  if (
    body.status !== undefined &&
    (typeof body.status !== 'string' || !['available', 'blocked'].includes(body.status))
  ) {
    return NextResponse.json({ error: 'Please select a valid status.' }, { status: 400 });
  }


  try {
    const user = await requireAuthenticatedHealerFromRequest(request);
    const slot = await createHealerAvailabilitySlot({
      healerUserId: user.id,
      startsAt: body.starts_at,
      endsAt: body.ends_at,
      mode: body.mode as HealerConsultationMode,
      status: body.status as 'available' | 'blocked' | undefined,
      locationLabel: typeof body.location_label === 'string' ? body.location_label : null,
      meetingProvider: typeof body.meeting_provider === 'string' ? body.meeting_provider : null,
    });

    return NextResponse.json({ slot }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating healer slot:', error);

    if (error instanceof HealerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
