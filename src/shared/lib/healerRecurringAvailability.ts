import {
  DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE,
  DEFAULT_RECURRING_SLOT_DURATION_MINUTES,
  RECURRING_AVAILABILITY_HORIZON_DAYS,
  ensureRecurringAvailabilitySlots as ensureCoreRecurringAvailabilitySlots,
  getHealerRecurringAvailabilityRule as getCoreHealerRecurringAvailabilityRule,
  upsertHealerRecurringAvailabilityRule as upsertCoreHealerRecurringAvailabilityRule,
  type HealerRecurringAvailabilityRule as CoreHealerRecurringAvailabilityRule,
} from './healerRecurringAvailabilityCore.ts';
import type { HealerConsultationMode } from './healers.ts';

export {
  DEFAULT_RECURRING_AVAILABILITY_TIME_ZONE,
  DEFAULT_RECURRING_SLOT_DURATION_MINUTES,
  RECURRING_AVAILABILITY_HORIZON_DAYS,
};

export type HealerRecurringAvailabilityRule = CoreHealerRecurringAvailabilityRule;

export function ensureRecurringAvailabilitySlots(
  healerUserIds: string[]
): Promise<void> {
  return ensureCoreRecurringAvailabilitySlots(healerUserIds);
}

export const ensureHealerRecurringAvailabilitySlots = ensureRecurringAvailabilitySlots;
export const getHealerRecurringAvailabilityRule = getCoreHealerRecurringAvailabilityRule;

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
  return upsertCoreHealerRecurringAvailabilityRule({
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
