import { NextRequest, NextResponse } from 'next/server';

import { DoctorAuthError, requireAuthenticatedDoctorFromRequest } from '@/src/features/doctor/lib/doctorAuth';
import {
  createDoctorAvailabilitySlot,
  getDoctorAvailabilityPageData,
  listDoctorAvailabilitySlots,
  saveDoctorRecurringAvailabilityRule,
  type DoctorAvailabilitySlot,
  type DoctorRecurringAvailabilityRule,
} from '@/src/features/doctor/lib/doctorPortal';
import type { DoctorConsultationMode } from '@/src/shared/lib/doctors';

type DoctorAvailabilityResponse =
  | { slots: DoctorAvailabilitySlot[]; recurring_rule: DoctorRecurringAvailabilityRule | null }
  | { slot: DoctorAvailabilitySlot }
  | { recurring_rule: DoctorRecurringAvailabilityRule; slots: DoctorAvailabilitySlot[] }
  | { error: string };

const VALID_MODES: DoctorConsultationMode[] = ['chat', 'voice', 'video', 'in_person'];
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
): Promise<NextResponse<DoctorAvailabilityResponse>> {
  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const { slots, recurring_rule } = await getDoctorAvailabilityPageData(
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
    console.error('Unexpected error while loading doctor availability:', error);

    if (error instanceof DoctorAuthError) {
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
): Promise<NextResponse<DoctorAvailabilityResponse>> {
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
    return NextResponse.json({ error: 'Select at least one weekday.' }, { status: 400 });
  }

  if (!isValidTimeValue(body.start_time) || !isValidTimeValue(body.end_time)) {
    return NextResponse.json(
      { error: 'A valid start_time and end_time are required.' },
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
      { error: 'The end time must be after the start time.' },
      { status: 400 }
    );
  }

  if (typeof body.mode !== 'string' || !VALID_MODES.includes(body.mode as DoctorConsultationMode)) {
    return NextResponse.json({ error: 'A valid mode is required.' }, { status: 400 });
  }

  const timeZone = normalizeTimeZone(body.timezone);

  if (typeof body.timezone === 'string' && body.timezone.trim().length > 0 && !timeZone) {
    return NextResponse.json({ error: 'A valid timezone is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const recurringRule = await saveDoctorRecurringAvailabilityRule({
      doctorUserId: user.id,
      weekdays,
      startTime,
      endTime,
      mode: body.mode as DoctorConsultationMode,
      locationLabel: typeof body.location_label === 'string' ? body.location_label : null,
      meetingProvider: typeof body.meeting_provider === 'string' ? body.meeting_provider : null,
      timeZone,
      isActive: typeof body.is_active === 'boolean' ? body.is_active : true,
    });
    const slots = await listDoctorAvailabilitySlots(user.id);

    return NextResponse.json({ recurring_rule: recurringRule, slots }, { status: 200 });
  } catch (error) {
    console.error('Unexpected error while saving recurring doctor availability:', error);

    if (error instanceof DoctorAuthError) {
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
): Promise<NextResponse<DoctorAvailabilityResponse>> {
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
      { error: 'starts_at and ends_at are required.' },
      { status: 400 }
    );
  }

  if (typeof body.mode !== 'string' || !VALID_MODES.includes(body.mode as DoctorConsultationMode)) {
    return NextResponse.json({ error: 'A valid mode is required.' }, { status: 400 });
  }

  if (
    body.status !== undefined &&
    (typeof body.status !== 'string' || !['available', 'blocked'].includes(body.status))
  ) {
    return NextResponse.json({ error: 'A valid status is required.' }, { status: 400 });
  }

  try {
    const user = await requireAuthenticatedDoctorFromRequest(request);
    const slot = await createDoctorAvailabilitySlot({
      doctorUserId: user.id,
      startsAt: body.starts_at,
      endsAt: body.ends_at,
      mode: body.mode as DoctorConsultationMode,
      status: body.status as 'available' | 'blocked' | undefined,
      locationLabel: typeof body.location_label === 'string' ? body.location_label : null,
      meetingProvider: typeof body.meeting_provider === 'string' ? body.meeting_provider : null,
    });

    return NextResponse.json({ slot }, { status: 201 });
  } catch (error) {
    console.error('Unexpected error while creating doctor slot:', error);

    if (error instanceof DoctorAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error.' },
      { status: 500 }
    );
  }
}
