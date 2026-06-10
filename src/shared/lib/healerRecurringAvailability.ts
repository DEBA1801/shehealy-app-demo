import {
  DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE,
  DEFAULT_RECURRING_SLOT_DURATION_MINUTES,
  RECURRING_AVAILABILITY_HORIZON_DAYS,
  ensureRecurringAvailabilitySlots as ensureDoctorRecurringAvailabilitySlots,
  getDoctorRecurringAvailabilityRule,
  upsertDoctorRecurringAvailabilityRule,
  type DoctorRecurringAvailabilityRule,
} from './doctorRecurringAvailability.ts';
import type { HealerConsultationMode } from './healers.ts';

export {
  DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE,
  DEFAULT_RECURRING_SLOT_DURATION_MINUTES,
  RECURRING_AVAILABILITY_HORIZON_DAYS,
};

export type HealerRecurringAvailabilityRule = DoctorRecurringAvailabilityRule;

export function ensureRecurringAvailabilitySlots(
  healerUserIds: string[]
): Promise<void> {
  return ensureDoctorRecurringAvailabilitySlots(healerUserIds);
}

export const ensureHealerRecurringAvailabilitySlots = ensureRecurringAvailabilitySlots;
export const getHealerRecurringAvailabilityRule = getDoctorRecurringAvailabilityRule;

export function upsertHealerRecurringAvailabilityRule(params: {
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
  return upsertDoctorRecurringAvailabilityRule({
    doctorUserId: params.healerUserId,
    weekdays: params.weekdays,
    startTime: params.startTime,
    endTime: params.endTime,
    mode: params.mode,
    locationLabel: params.locationLabel,
    meetingProvider: params.meetingProvider,
    timeZone: params.timeZone,
    isActive: params.isActive,
  });
}
