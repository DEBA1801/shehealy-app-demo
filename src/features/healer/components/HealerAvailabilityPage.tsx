"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./HealerAvailabilityPage.module.css";
import { 
  Clock, 
  Check, 
  ChevronLeft, 
  ChevronRight, 
  AlertCircle, 
  Lock, 
  Sparkles,
  Info,
  CalendarOff
} from "lucide-react";
import { HealerPortalLoadingState } from "./HealerPortalStates.tsx";
import { hasInitialAvailabilityData } from "../lib/healerPortalInitialState.ts";
import type {
  HealerAvailabilitySlot,
  HealerRecurringAvailabilityRule,
} from "../lib/healerPortal.ts";
import { getClientAccessToken } from "@/src/shared/lib/clientSession";
import { SUCCESS_TOAST_AUTO_DISMISS_MS } from "@/src/shared/lib/toast";

type HealerAvailabilityResponse =
  | {
      slots: HealerAvailabilitySlot[];
      recurring_rule: HealerRecurringAvailabilityRule | null;
    }
  | { slot: HealerAvailabilitySlot }
  | {
      slots: HealerAvailabilitySlot[];
      recurring_rule: HealerRecurringAvailabilityRule;
    }
  | { error: string };

type WeekdayOption = {
  value: number;
  label: string;
};
type HealerAvailabilityPageProps = {
  initialAvailability?: {
    slots: HealerAvailabilitySlot[];
    recurring_rule: HealerRecurringAvailabilityRule | null;
  } | null;
  variant?: "default" | "onboarding";
  onSaveSuccess?: () => void;
};

const WEEKDAY_OPTIONS: WeekdayOption[] = [
  { value: 1, label: "MON" },
  { value: 2, label: "TUE" },
  { value: 3, label: "WED" },
  { value: 4, label: "THURS" },
  { value: 5, label: "FRI" },
  { value: 6, label: "SAT" },
  { value: 0, label: "SUN" },
];

const DEFAULT_CONSULTATION_MODE = "video" as const;
const DEFAULT_LOCATION_LABEL = "Online via SheHealy";
const CONSULTATION_SLOT_DURATION_MINUTES = 60;
const ROLLING_AVAILABILITY_PREVIEW_DAYS = 90;
const SAVE_SUCCESS_VISIBLE_MS = SUCCESS_TOAST_AUTO_DISMISS_MS;

function formatTimeOnly(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatDateOnly(dateString: string): string {
  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function toLocalDateInputValue(date: Date): string {
  const normalized = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000,
  );
  return normalized.toISOString().slice(0, 10);
}

function getLocalDateKeyFromIso(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return dateString.slice(0, 10);
  }

  return toLocalDateInputValue(date);
}

function combineDateAndTime(dateValue: string, timeValue: string): string {
  return new Date(`${dateValue}T${timeValue}:00`).toISOString();
}

function addMinutesToIso(isoString: string, minutes: number): string {
  return new Date(
    new Date(isoString).getTime() + minutes * 60_000,
  ).toISOString();
}

function buildConsultationSlotPreview(
  startTimeValue: string,
  endTimeValue: string,
): Array<{ key: string; label: string }> {
  if (!startTimeValue || !endTimeValue || startTimeValue >= endTimeValue) {
    return [];
  }

  const previewDate = "2026-01-01";
  const windowStart = combineDateAndTime(previewDate, startTimeValue);
  const windowEnd = combineDateAndTime(previewDate, endTimeValue);
  const previewSlots: Array<{ key: string; label: string }> = [];
  let slotStart = windowStart;

  while (
    new Date(
      addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES),
    ).getTime() <= new Date(windowEnd).getTime()
  ) {
    const slotEnd = addMinutesToIso(
      slotStart,
      CONSULTATION_SLOT_DURATION_MINUTES,
    );
    previewSlots.push({
      key: slotStart,
      label: `${formatTimeOnly(slotStart)} - ${formatTimeOnly(slotEnd)}`,
    });
    slotStart = slotEnd;
  }

  return previewSlots;
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function parseMonthKey(value: string): Date {
  const [year, month] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, 1);
}

function getMonthReferenceCalendar(
  selectedDays: number[],
  referenceDate: Date,
  rangeStart: string,
  rangeEnd: string,
  blockedDates: Set<string>,
): Array<
  | {
      kind: "empty";
      key: string;
    }
  | {
      kind: "day";
      key: string;
      dayNumber: number;
      dateValue: string;
      isAvailable: boolean;
      isBlocked: boolean;
    }
> {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const cells: Array<
    | { kind: "empty"; key: string }
    | {
        kind: "day";
        key: string;
        dayNumber: number;
        dateValue: string;
        isAvailable: boolean;
        isBlocked: boolean;
      }
  > = [];

  for (let index = 0; index < firstOfMonth.getDay(); index += 1) {
    cells.push({ kind: "empty", key: `empty-${index}` });
  }

  for (let day = 1; day <= lastOfMonth.getDate(); day += 1) {
    const currentDate = new Date(year, month, day);
    const dateValue = toLocalDateInputValue(currentDate);
    const isWithinRange =
      (!rangeStart || dateValue >= rangeStart) &&
      (!rangeEnd || dateValue <= rangeEnd);
    const isSelectedWeekday = selectedDays.includes(currentDate.getDay());
    const isBlocked = blockedDates.has(dateValue);

    cells.push({
      kind: "day",
      key: dateValue,
      dayNumber: day,
      dateValue,
      isAvailable: isWithinRange && isSelectedWeekday && !isBlocked,
      isBlocked,
    });
  }

  return cells;
}

export default function HealerAvailabilityPage({
  initialAvailability = null,
  variant = "default",
  onSaveSuccess,
}: HealerAvailabilityPageProps) {
  const [loading, setLoading] = useState(
    !hasInitialAvailabilityData(initialAvailability),
  );
  const [initialized, setInitialized] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [blockingDates, setBlockingDates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveSucceededTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [datePopup, setDatePopup] = useState<{
    dateValue: string;
    message: string;
  } | null>(null);
  const [slots, setSlots] = useState<HealerAvailabilitySlot[]>(
    initialAvailability?.slots ?? [],
  );
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [scheduleStep, setScheduleStep] = useState<"days" | "time">("days");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("16:00");
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [viewedMonth, setViewedMonth] = useState("");
  const [pendingDateAction, setPendingDateAction] = useState<{
    dateValue: string;
    action: "block" | "unblock";
  } | null>(null);

  function clearSaveSucceededTimeout() {
    if (saveSucceededTimeoutRef.current) {
      clearTimeout(saveSucceededTimeoutRef.current);
      saveSucceededTimeoutRef.current = null;
    }
  }

  useEffect(() => {
    const today = new Date();
    const rollingPreviewWindowEnd = new Date(
      today.getTime() +
        (ROLLING_AVAILABILITY_PREVIEW_DAYS - 1) * 24 * 60 * 60 * 1000,
    );
    const initialStart = toLocalDateInputValue(today);
    const initialEnd = toLocalDateInputValue(rollingPreviewWindowEnd);

    setRangeStart(initialStart);
    setRangeEnd(initialEnd);
    setViewedMonth(getMonthKey(today));
    setTimeZone(
      Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
    );
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (!initialAvailability?.recurring_rule) {
      return;
    }

    setSelectedWeekdays(initialAvailability.recurring_rule.weekdays);
    setStartTime(initialAvailability.recurring_rule.start_time.slice(0, 5));
    setEndTime(initialAvailability.recurring_rule.end_time.slice(0, 5));
    setTimeZone(initialAvailability.recurring_rule.timezone || "Asia/Kolkata");
  }, [initialAvailability]);

  useEffect(
    () => () => {
      if (saveSucceededTimeoutRef.current) {
        clearTimeout(saveSucceededTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (hasInitialAvailabilityData(initialAvailability)) {
      return;
    }

    let active = true;

    async function loadSlots() {
      setLoading(true);
      setError(null);

      try {
        const accessToken = await getClientAccessToken();

        if (!accessToken) {
          window.location.href =
            "/auth?type=healer&next=%2Fhealer%2Favailability";
          return;
        }

        const response = await fetch("/api/healer/availability", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        const data = (await response.json()) as HealerAvailabilityResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !("slots" in data)) {
          throw new Error(
            "error" in data ? data.error : "Failed to load availability.",
          );
        }

        setSlots(data.slots);
        if (data.recurring_rule) {
          setSelectedWeekdays(data.recurring_rule.weekdays);
          setStartTime(data.recurring_rule.start_time.slice(0, 5));
          setEndTime(data.recurring_rule.end_time.slice(0, 5));
          setTimeZone(data.recurring_rule.timezone || "Asia/Kolkata");
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while loading availability.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSlots();

    return () => {
      active = false;
    };
  }, [initialAvailability]);

  const blockedSlots = useMemo(
    () => slots.filter((slot) => slot.status === "blocked"),
    [slots],
  );
  const blockedDateLabels = useMemo(
    () =>
      [
        ...new Set(
          blockedSlots.map((slot) => getLocalDateKeyFromIso(slot.starts_at)),
        ),
      ].sort(),
    [blockedSlots],
  );
  const blockedDateSet = useMemo(
    () => new Set(blockedDateLabels),
    [blockedDateLabels],
  );
  const slotsByDate = useMemo(() => {
    const grouped = new Map<string, HealerAvailabilitySlot[]>();

    for (const slot of slots) {
      const slotDate = getLocalDateKeyFromIso(slot.starts_at);
      const current = grouped.get(slotDate) ?? [];
      current.push(slot);
      grouped.set(slotDate, current);
    }

    return grouped;
  }, [slots]);
  const selectedWeekdayLabels = useMemo(
    () =>
      WEEKDAY_OPTIONS.filter((option) =>
        selectedWeekdays.includes(option.value),
      ).map((option) => option.label),
    [selectedWeekdays],
  );
  const monthReferenceDate = useMemo(
    () => (viewedMonth ? parseMonthKey(viewedMonth) : null),
    [viewedMonth],
  );
  const monthCalendarCells = useMemo(
    () =>
      monthReferenceDate
        ? getMonthReferenceCalendar(
            selectedWeekdays,
            monthReferenceDate,
            rangeStart,
            rangeEnd,
            blockedDateSet,
          )
        : [],
    [
      selectedWeekdays,
      monthReferenceDate,
      rangeStart,
      rangeEnd,
      blockedDateSet,
    ],
  );
  const monthTitle = useMemo(
    () =>
      monthReferenceDate
        ? new Intl.DateTimeFormat("en-IN", {
            month: "long",
            year: "numeric",
          }).format(monthReferenceDate)
        : "",
    [monthReferenceDate],
  );
  const consultationSlotPreview = useMemo(
    () => buildConsultationSlotPreview(startTime, endTime),
    [startTime, endTime],
  );
  const minMonthKey = useMemo(
    () => (rangeStart ? getMonthKey(new Date(`${rangeStart}T00:00:00`)) : ""),
    [rangeStart],
  );
  const maxMonthKey = useMemo(
    () => (rangeEnd ? getMonthKey(new Date(`${rangeEnd}T00:00:00`)) : ""),
    [rangeEnd],
  );
  const canGoPrevMonth = Boolean(minMonthKey) && viewedMonth > minMonthKey;
  const canGoNextMonth = Boolean(maxMonthKey) && viewedMonth < maxMonthKey;

  function toggleWeekday(dayValue: number) {
    setSelectedWeekdays((current) =>
      current.includes(dayValue)
        ? current.filter((entry) => entry !== dayValue)
        : [...current, dayValue].sort((left, right) => left - right),
    );
  }

  async function withHealerSession<T>(
    callback: (accessToken: string) => Promise<T>,
  ): Promise<T> {
    const accessToken = await getClientAccessToken();

    if (!accessToken) {
      window.location.href = "/auth?type=healer&next=%2Fhealer%2Favailability";
      throw new Error("Please sign in again to continue.");
    }

    return callback(accessToken);
  }

  async function createSlotsWithAccessToken(
    accessToken: string,
    payloads: Array<{
      starts_at: string;
      ends_at: string;
      mode: "video";
      status?: "available" | "blocked";
      location_label: string;
      meeting_provider: null;
    }>,
  ): Promise<HealerAvailabilitySlot[]> {
    if (payloads.length === 0) {
      return [];
    }

    const createdSlots = await Promise.all(
      payloads.map(async (payload) => {
        const response = await fetch("/api/healer/availability", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        });

        const data = (await response.json()) as HealerAvailabilityResponse;

        if (!response.ok || !("slot" in data)) {
          throw new Error(
            "error" in data ? data.error : "Failed to create slot.",
          );
        }

        return data.slot;
      }),
    );

    return createdSlots;
  }

  async function patchSlotStatus(
    accessToken: string,
    slotId: string,
    status: "available" | "blocked" | "cancelled",
  ): Promise<HealerAvailabilitySlot> {
    const response = await fetch(`/api/healer/availability/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ status }),
    });

    const data = (await response.json()) as HealerAvailabilityResponse;

    if (!response.ok || !("slot" in data)) {
      throw new Error("error" in data ? data.error : "Failed to update slot.");
    }

    return data.slot;
  }

  async function handleAvailabilitySubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setSavingAvailability(true);
    setSaveSucceeded(false);
    clearSaveSucceededTimeout();
    setError(null);

    try {
      if (selectedWeekdays.length === 0) {
        throw new Error("Please select at least one day of the week.");
      }

      if (!rangeStart || !rangeEnd) {
        throw new Error("Please select both a start date and an end date.");
      }

      if (rangeStart > rangeEnd) {
        throw new Error("Please select an end date that is after the start date.");
      }

      if (!startTime || !endTime || startTime >= endTime) {
        throw new Error("Please select a valid time window.");
      }


      if (consultationSlotPreview.length === 0) {
        throw new Error(
          "No full 60-minute consultation slots fit inside this schedule.",
        );
      }

      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        window.location.href =
          "/auth?type=healer&next=%2Fhealer%2Favailability";
        return;
      }

      const response = await fetch("/api/healer/availability", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          weekdays: selectedWeekdays,
          start_time: startTime,
          end_time: endTime,
          mode: DEFAULT_CONSULTATION_MODE,
          location_label: DEFAULT_LOCATION_LABEL,
          meeting_provider: null,
          timezone: timeZone,
          is_active: true,
        }),
      });
      const data = (await response.json()) as HealerAvailabilityResponse;

      if (!response.ok || !("slots" in data)) {
        throw new Error(
          "error" in data
            ? data.error
            : "Failed to save recurring availability.",
        );
      }

      setSlots(data.slots);
      setPendingDateAction(null);
      setSaveSucceeded(true);
      if (onSaveSuccess) {
        onSaveSuccess();
      }
      saveSucceededTimeoutRef.current = setTimeout(() => {
        setSaveSucceeded(false);
        saveSucceededTimeoutRef.current = null;
      }, SAVE_SUCCESS_VISIBLE_MS);
    } catch (caughtError) {
      setSaveSucceeded(false);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while saving availability.",
      );
    } finally {
      setSavingAvailability(false);
    }
  }

  async function unblockDate(dateValue: string) {
    setBlockingDates(true);
    setError(null);
    setDatePopup(null);

    try {
      const dateSlots = slotsByDate.get(dateValue) ?? [];
      const blockedSlotsOnDate = dateSlots.filter(
        (slot) => slot.status === "blocked",
      );

      const updatedSlots = await withHealerSession(async (accessToken) =>
        Promise.all(
          blockedSlotsOnDate.map((slot) =>
            patchSlotStatus(
              accessToken,
              slot.id,
              slot.starts_at.slice(11, 16) === "00:00" &&
                slot.ends_at.slice(11, 16) === "23:59"
                ? "cancelled"
                : "available",
            ),
          ),
        ),
      );

      setSlots((current) =>
        current
          .map(
            (slot) =>
              updatedSlots.find((updated) => updated.id === slot.id) ?? slot,
          )
          .filter((slot) => slot.status !== "cancelled")
          .sort((left, right) => left.starts_at.localeCompare(right.starts_at)),
      );
      setPendingDateAction(null);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating blocked dates.",
      );
    } finally {
      setBlockingDates(false);
    }
  }

  async function blockDate(dateValue: string) {
    setBlockingDates(true);
    setError(null);
    setDatePopup(null);

    try {
      const dateSlots = slotsByDate.get(dateValue) ?? [];
      const hasBookedSlotOnDate = dateSlots.some(
        (slot) => slot.status === "booked",
      );

      if (hasBookedSlotOnDate) {
        setPendingDateAction(null);
        setDatePopup({
          dateValue,
          message:
            "This date has a booked appointment. Please reschedule the appointment before blocking the date.",
        });
        return;
      }

      const availableSlotsOnDate = dateSlots.filter(
        (slot) => slot.status === "available",
      );
      const needsBlockedEntry = dateSlots.length === 0;

      const { updatedSlots, createdSlots } = await withHealerSession(
        async (accessToken) => {
          const updated = await Promise.all(
            availableSlotsOnDate.map((slot) =>
              patchSlotStatus(accessToken, slot.id, "blocked"),
            ),
          );
          const created = needsBlockedEntry
            ? await createSlotsWithAccessToken(accessToken, [
                {
                  starts_at: combineDateAndTime(dateValue, "00:00"),
                  ends_at: combineDateAndTime(dateValue, "23:59"),
                  mode: DEFAULT_CONSULTATION_MODE,
                  status: "blocked",
                  location_label: DEFAULT_LOCATION_LABEL,
                  meeting_provider: null,
                },
              ])
            : [];

          return {
            updatedSlots: updated,
            createdSlots: created,
          };
        },
      );

      setSlots((current) => {
        const updatedMap = new Map(updatedSlots.map((slot) => [slot.id, slot]));
        const nextSlots = current.map(
          (slot) => updatedMap.get(slot.id) ?? slot,
        );
        return [...nextSlots, ...createdSlots].sort((left, right) =>
          left.starts_at.localeCompare(right.starts_at),
        );
      });
      setPendingDateAction(null);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating blocked dates.",
      );
    } finally {
      setBlockingDates(false);
    }
  }

  if (variant === "onboarding") {
    return (
      <>
        {initialized && !loading && !error && (
          <div className={styles.stepperContainer}>
            <div className={`${styles.stepperItem} ${scheduleStep === "days" ? styles.stepperItemActive : ""}`}>
              <span className={styles.stepperNumber}>1</span>
              <span>Choose Days</span>
            </div>
            <div className={styles.stepperLine} />
            <div className={`${styles.stepperItem} ${scheduleStep === "time" ? styles.stepperItemActive : ""}`}>
              <span className={styles.stepperNumber}>2</span>
              <span>Set Hours</span>
            </div>
          </div>
        )}

        {!initialized || loading ? (
          <HealerPortalLoadingState
            metricCount={0}
            panelCount={3}
            title="Loading availability"
            body="Pulling together your consultation schedule."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <div className="flex items-start gap-3">
              <AlertCircle className="text-red-600 mt-0.5" size={20} />
              <div>
                <h2 className={styles.sectionTitle}>Availability issue</h2>
                <p className={styles.sectionBody}>{error}</p>
              </div>
            </div>
          </section>
        ) : null}

        {initialized && !loading && !error ? (
          <div className={styles.availabilityColumns}>
            <div className={styles.availabilityMain}>
              {scheduleStep === "days" ? (
                <section className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Step 1</p>
                      <h2 className={styles.sectionTitle}>
                        Choose available days
                      </h2>
                    </div>
                  </div>

                  <p className={styles.sectionBody}>
                    Pick the weekdays when you usually want to accept
                    consultations.
                  </p>

                  <div className={styles.calendarCard}>
                    <div className={styles.weekdayPillGrid}>
                      {WEEKDAY_OPTIONS.map((option) => {
                        const isActive = selectedWeekdays.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            className={`${styles.weekdaySelectPill} ${
                              isActive ? styles.weekdaySelectPillActive : ""
                            }`.trim()}
                            type="button"
                            onClick={() => toggleWeekday(option.value)}
                            aria-pressed={isActive}
                          >
                            <span className={styles.weekdayPillText}>{option.label}</span>
                            <span className={`${styles.weekdayPillIndicator} ${
                              isActive ? styles.weekdayPillIndicatorActive : ""
                            }`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.inlineActions}>
                    <button
                      className={styles.primaryButton}
                      type="button"
                      disabled={selectedWeekdays.length === 0}
                      onClick={() => setScheduleStep("time")}
                    >
                      <span>Continue to hours</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </section>
              ) : (
                <section className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Step 2</p>
                      <h2 className={styles.sectionTitle}>
                        Choose daily availability window
                      </h2>
                    </div>
                  </div>

                  <form
                    className={styles.formStack}
                    onSubmit={handleAvailabilitySubmit}
                  >
                    <div className={styles.selectionSummary}>
                      <span className={styles.summaryChipLabel}>
                        Selected Days
                      </span>
                      <div className={styles.tagRow}>
                        {selectedWeekdayLabels.map((label) => (
                          <span key={label} className={styles.tag}>
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className={styles.formGrid}>
                      <label className={styles.fieldStack}>
                        <span className={styles.inputLabel}>Start time</span>
                        <div className="relative">
                          <input
                            className={styles.input}
                            type="time"
                            value={startTime}
                            onChange={(event) => setStartTime(event.target.value)}
                          />
                        </div>
                      </label>
                      <label className={styles.fieldStack}>
                        <span className={styles.inputLabel}>End time</span>
                        <div className="relative">
                          <input
                            className={styles.input}
                            type="time"
                            value={endTime}
                            onChange={(event) => setEndTime(event.target.value)}
                          />
                        </div>
                      </label>
                    </div>

                    <div className={styles.selectionSummary}>
                      <span className={styles.summaryChipLabel}>
                        60-minute consultation slots to be created
                      </span>
                      {consultationSlotPreview.length > 0 ? (
                        <div className={styles.tagRow}>
                          {consultationSlotPreview.map((slot) => (
                            <span key={slot.key} className={styles.tag}>
                              <Clock size={12} className="inline mr-1 text-purple-400" />
                              {slot.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className={styles.sectionBody}>
                          Pick a valid daily window with at least one full
                          60-minute consultation.
                        </p>
                      )}
                    </div>

                    <div className={styles.infoBanner}>
                      <Info size={16} className="shrink-0 mt-0.5 text-purple-500" />
                      <div>
                        Consultations will be online through SheHealy. Meeting
                        details will be shared to you via email once you receive
                        an appointment.
                      </div>
                    </div>

                    <div className={styles.inlineActions}>
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={() => setScheduleStep("days")}
                      >
                        <ChevronLeft size={16} />
                        <span>Back to days</span>
                      </button>
                      <button
                        className={styles.primaryButton}
                        type="submit"
                        disabled={savingAvailability || saveSucceeded}
                      >
                        {savingAvailability ? (
                          <span
                            className={styles.buttonContent}
                            aria-live="polite"
                          >
                            <span
                              className={styles.loadingSpinner}
                              aria-hidden="true"
                            />
                            <span>Saving schedule...</span>
                          </span>
                        ) : saveSucceeded ? (
                          <span
                            className={styles.buttonContent}
                            aria-live="polite"
                          >
                            <Check size={16} className="text-green-400" />
                            <span>Saved Successfully</span>
                          </span>
                        ) : (
                          <>
                            <span>{variant === "onboarding" ? "Complete onboarding" : "Save recurring availability"}</span>
                            <Check size={16} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Block Dates</p>
                    <h2 className={styles.sectionTitle}>
                      Blocked dates chosen
                    </h2>
                  </div>
                </div>

                {blockedDateLabels.length > 0 ? (
                  <div className={styles.tagRow}>
                    {blockedDateLabels.map((dateValue) => (
                      <span key={dateValue} className={styles.tag}>
                        <CalendarOff size={12} className="inline mr-1 text-red-400" />
                        {formatDateOnly(dateValue)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className={styles.sectionBody}>
                    Click a date in the month reference calendar to block it.
                    Click a red blocked date again to unblock it.
                  </p>
                )}
              </section>
            </div>

            <div className={styles.availabilitySide}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Upcoming availability</p>
                    <h2 className={styles.sectionTitle}>
                      Monthly reference schedule
                    </h2>
                  </div>
                </div>

                {selectedWeekdays.length > 0 ? (
                  <div className={styles.calendarCard}>
                    <div className={styles.monthHeaderRow}>
                      <p className={styles.itemTitle}>{monthTitle}</p>
                      <p className={styles.itemMeta}>
                        Click a date to block it. Click a red date again to
                        unblock it.
                      </p>
                    </div>
                    <div className={styles.monthWeekHeader}>
                      {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(
                        (label) => (
                          <span
                            key={label}
                            className={styles.monthWeekHeaderCell}
                          >
                            {label}
                          </span>
                        ),
                      )}
                    </div>
                    <div className={styles.monthGrid}>
                      {monthCalendarCells.map((cell) =>
                        cell.kind === "empty" ? (
                          <div
                            key={cell.key}
                            className={styles.monthDayEmpty}
                          />
                        ) : (
                          <div
                            key={cell.key}
                            tabIndex={0}
                            role="button"
                            className={`${styles.monthDayCell} ${
                              cell.isBlocked ? styles.monthDayCellBlocked : ""
                            } ${
                              cell.isAvailable ? styles.monthDayCellActive : ""
                            } ${
                              (pendingDateAction?.dateValue === cell.dateValue || datePopup?.dateValue === cell.dateValue)
                                ? styles.monthDayCellWithPopup
                                : ""
                            }`.trim()}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                if (blockingDates) return;
                                setDatePopup(null);
                                if (cell.isBlocked) {
                                  setPendingDateAction((current) =>
                                    current?.dateValue === cell.dateValue &&
                                    current.action === "unblock"
                                      ? null
                                      : {
                                          dateValue: cell.dateValue,
                                          action: "unblock",
                                        },
                                  );
                                } else {
                                  setPendingDateAction((current) =>
                                    current?.dateValue === cell.dateValue &&
                                    current.action === "block"
                                      ? null
                                      : {
                                          dateValue: cell.dateValue,
                                          action: "block",
                                        },
                                  );
                                }
                              }
                            }}
                            onClick={() => {
                              if (blockingDates) {
                                return;
                              }

                              setDatePopup(null);

                              if (cell.isBlocked) {
                                setPendingDateAction((current) =>
                                  current?.dateValue === cell.dateValue &&
                                  current.action === "unblock"
                                    ? null
                                    : {
                                        dateValue: cell.dateValue,
                                        action: "unblock",
                                      },
                                );
                                return;
                              }

                              setPendingDateAction((current) =>
                                current?.dateValue === cell.dateValue &&
                                current.action === "block"
                                  ? null
                                  : {
                                      dateValue: cell.dateValue,
                                      action: "block",
                                    },
                              );
                            }}
                          >
                            {cell.dayNumber}
                            {pendingDateAction?.dateValue === cell.dateValue ? (
                              <div
                                className={styles.inlineConfirm}
                                onClick={(event) => event.stopPropagation()}
                              >
                                <p className={styles.inlineConfirmText}>
                                  {pendingDateAction.action === "unblock"
                                    ? "Unblock?"
                                    : "Block?"}
                                </p>
                                <div className={styles.inlineConfirmActions}>
                                  <button
                                    className={styles.inlineConfirmButton}
                                    type="button"
                                    onClick={() =>
                                      void (pendingDateAction.action ===
                                      "unblock"
                                        ? unblockDate(cell.dateValue)
                                        : blockDate(cell.dateValue))
                                    }
                                  >
                                    Yes
                                  </button>
                                  <button
                                    className={styles.inlineConfirmButtonMuted}
                                    type="button"
                                    onClick={() => setPendingDateAction(null)}
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            ) : null}
                            {datePopup?.dateValue === cell.dateValue ? (
                              <div
                                className={styles.dateWarningPopup}
                                role="alertdialog"
                                aria-live="polite"
                                aria-label="Unable to block date"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <div className={styles.dateWarningPopupHeader}>
                                  <div className="flex items-start gap-1.5">
                                    <Lock size={12} className="text-red-500 mt-0.5" />
                                    <div>
                                      <p className={styles.kicker}>
                                        Unable to block
                                      </p>
                                      <p className={styles.dateWarningPopupTitle}>
                                        Reschedule first
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    className={styles.dateWarningPopupClose}
                                    type="button"
                                    aria-label="Dismiss blocked date message"
                                    onClick={() => setDatePopup(null)}
                                  >
                                    ×
                                  </button>
                                </div>
                                <p className={styles.dateWarningPopupBody}>
                                  {datePopup.message}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        ),
                      )}
                    </div>
                    <div className={styles.monthNavRow}>
                      <button
                        className={styles.monthNavButton}
                        type="button"
                        disabled={!canGoPrevMonth}
                        onClick={() => {
                          if (!monthReferenceDate) {
                            return;
                          }

                          setViewedMonth(
                            getMonthKey(addMonths(monthReferenceDate, -1)),
                          );
                        }}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        className={styles.monthNavButton}
                        type="button"
                        disabled={!canGoNextMonth}
                        onClick={() => {
                          if (!monthReferenceDate) {
                            return;
                          }

                          setViewedMonth(
                            getMonthKey(addMonths(monthReferenceDate, 1)),
                          );
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <article className={styles.itemCard}>
                    <p className={styles.itemTitle}>No weekdays selected yet</p>
                    <p className={styles.itemBody}>
                      Choose your working days on the left to preview the month
                      pattern here.
                    </p>
                  </article>
                )}
              </section>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>
              <Sparkles size={12} />
              <span>Availability</span>
            </p>
            <h1 className={styles.title}>
              Set weekly hours and block off dates
            </h1>
            <p className={styles.body}>
              Choose the recurring days and time window when you want to be
              bookable, then block specific dates when you will not be
              available.
            </p>
          </div>
        </section>

        {initialized && !loading && !error && (
          <div className={styles.stepperContainer}>
            <div className={`${styles.stepperItem} ${scheduleStep === "days" ? styles.stepperItemActive : ""}`}>
              <span className={styles.stepperNumber}>1</span>
              <span>Choose Days</span>
            </div>
            <div className={styles.stepperLine} />
            <div className={`${styles.stepperItem} ${scheduleStep === "time" ? styles.stepperItemActive : ""}`}>
              <span className={styles.stepperNumber}>2</span>
              <span>Set Hours</span>
            </div>
          </div>
        )}

        {!initialized || loading ? (
          <HealerPortalLoadingState
            metricCount={0}
            panelCount={3}
            title="Loading availability"
            body="Pulling together your consultation schedule."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <div className="flex items-start gap-3">
              <AlertCircle className="text-red-600 mt-0.5" size={20} />
              <div>
                <h2 className={styles.sectionTitle}>Availability issue</h2>
                <p className={styles.sectionBody}>{error}</p>
              </div>
            </div>
          </section>
        ) : null}

        {initialized && !loading && !error ? (
          <div className={styles.availabilityColumns}>
            <div className={styles.availabilityMain}>
              {scheduleStep === "days" ? (
                <section className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Step 1</p>
                      <h2 className={styles.sectionTitle}>
                        Choose available days
                      </h2>
                    </div>
                  </div>

                  <p className={styles.sectionBody}>
                    Pick the weekdays when you usually want to accept
                    consultations.
                  </p>

                  <div className={styles.calendarCard}>
                    <div className={styles.weekdayPillGrid}>
                      {WEEKDAY_OPTIONS.map((option) => {
                        const isActive = selectedWeekdays.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            className={`${styles.weekdaySelectPill} ${
                              isActive ? styles.weekdaySelectPillActive : ""
                            }`.trim()}
                            type="button"
                            onClick={() => toggleWeekday(option.value)}
                            aria-pressed={isActive}
                          >
                            <span className={styles.weekdayPillText}>{option.label}</span>
                            <span className={`${styles.weekdayPillIndicator} ${
                              isActive ? styles.weekdayPillIndicatorActive : ""
                            }`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.inlineActions}>
                    <button
                      className={styles.primaryButton}
                      type="button"
                      disabled={selectedWeekdays.length === 0}
                      onClick={() => setScheduleStep("time")}
                    >
                      <span>Continue to hours</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </section>
              ) : (
                <section className={styles.panel}>
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.kicker}>Step 2</p>
                      <h2 className={styles.sectionTitle}>
                        Choose daily availability window
                      </h2>
                    </div>
                  </div>

                  <form
                    className={styles.formStack}
                    onSubmit={handleAvailabilitySubmit}
                  >
                    <div className={styles.selectionSummary}>
                      <span className={styles.summaryChipLabel}>
                        Selected Days
                      </span>
                      <div className={styles.tagRow}>
                        {selectedWeekdayLabels.map((label) => (
                          <span key={label} className={styles.tag}>
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className={styles.formGrid}>
                      <label className={styles.fieldStack}>
                        <span className={styles.inputLabel}>Start time</span>
                        <div className="relative">
                          <input
                            className={styles.input}
                            type="time"
                            value={startTime}
                            onChange={(event) => setStartTime(event.target.value)}
                          />
                        </div>
                      </label>
                      <label className={styles.fieldStack}>
                        <span className={styles.inputLabel}>End time</span>
                        <div className="relative">
                          <input
                            className={styles.input}
                            type="time"
                            value={endTime}
                            onChange={(event) => setEndTime(event.target.value)}
                          />
                        </div>
                      </label>
                    </div>

                    <div className={styles.selectionSummary}>
                      <span className={styles.summaryChipLabel}>
                        60-minute consultation slots to be created
                      </span>
                      {consultationSlotPreview.length > 0 ? (
                        <div className={styles.tagRow}>
                          {consultationSlotPreview.map((slot) => (
                            <span key={slot.key} className={styles.tag}>
                              <Clock size={12} className="inline mr-1 text-purple-400" />
                              {slot.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className={styles.sectionBody}>
                          Pick a valid daily window with at least one full
                          60-minute consultation.
                        </p>
                      )}
                    </div>

                    <div className={styles.infoBanner}>
                      <Info size={16} className="shrink-0 mt-0.5 text-purple-500" />
                      <div>
                        Consultations will be online through SheHealy. Meeting
                        details will be shared to you via email once you receive
                        an appointment.
                      </div>
                    </div>

                    <div className={styles.inlineActions}>
                      <button
                        className={styles.secondaryButton}
                        type="button"
                        onClick={() => setScheduleStep("days")}
                      >
                        <ChevronLeft size={16} />
                        <span>Back to days</span>
                      </button>
                      <button
                        className={styles.primaryButton}
                        type="submit"
                        disabled={savingAvailability || saveSucceeded}
                      >
                        {savingAvailability ? (
                          <span
                            className={styles.buttonContent}
                            aria-live="polite"
                          >
                            <span
                              className={styles.loadingSpinner}
                              aria-hidden="true"
                            />
                            <span>Saving schedule...</span>
                          </span>
                        ) : saveSucceeded ? (
                          <span
                            className={styles.buttonContent}
                            aria-live="polite"
                          >
                            <Check size={16} className="text-green-400" />
                            <span>Saved Successfully</span>
                          </span>
                        ) : (
                          <>
                            <span>Save recurring availability</span>
                            <Check size={16} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Block Dates</p>
                    <h2 className={styles.sectionTitle}>
                      Blocked dates chosen
                    </h2>
                  </div>
                </div>

                {blockedDateLabels.length > 0 ? (
                  <div className={styles.tagRow}>
                    {blockedDateLabels.map((dateValue) => (
                      <span key={dateValue} className={styles.tag}>
                        <CalendarOff size={12} className="inline mr-1 text-red-400" />
                        {formatDateOnly(dateValue)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className={styles.sectionBody}>
                    Click a date in the month reference calendar to block it.
                    Click a red blocked date again to unblock it.
                  </p>
                )}
              </section>
            </div>

            <div className={styles.availabilitySide}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Upcoming availability</p>
                    <h2 className={styles.sectionTitle}>
                      Monthly reference schedule
                    </h2>
                  </div>
                </div>

                {selectedWeekdays.length > 0 ? (
                  <div className={styles.calendarCard}>
                    <div className={styles.monthHeaderRow}>
                      <p className={styles.itemTitle}>{monthTitle}</p>
                      <p className={styles.itemMeta}>
                        Click a date to block it. Click a red date again to
                        unblock it.
                      </p>
                    </div>
                    <div className={styles.monthWeekHeader}>
                      {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(
                        (label) => (
                          <span
                            key={label}
                            className={styles.monthWeekHeaderCell}
                          >
                            {label}
                          </span>
                        ),
                      )}
                    </div>
                    <div className={styles.monthGrid}>
                      {monthCalendarCells.map((cell) =>
                        cell.kind === "empty" ? (
                          <div
                            key={cell.key}
                            className={styles.monthDayEmpty}
                          />
                        ) : (
                          <div
                            key={cell.key}
                            tabIndex={0}
                            role="button"
                            className={`${styles.monthDayCell} ${
                              cell.isBlocked ? styles.monthDayCellBlocked : ""
                            } ${
                              cell.isAvailable ? styles.monthDayCellActive : ""
                            } ${
                              (pendingDateAction?.dateValue === cell.dateValue || datePopup?.dateValue === cell.dateValue)
                                ? styles.monthDayCellWithPopup
                                : ""
                            }`.trim()}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                if (blockingDates) return;
                                setDatePopup(null);
                                if (cell.isBlocked) {
                                  setPendingDateAction((current) =>
                                    current?.dateValue === cell.dateValue &&
                                    current.action === "unblock"
                                      ? null
                                      : {
                                          dateValue: cell.dateValue,
                                          action: "unblock",
                                        },
                                  );
                                } else {
                                  setPendingDateAction((current) =>
                                    current?.dateValue === cell.dateValue &&
                                    current.action === "block"
                                      ? null
                                      : {
                                          dateValue: cell.dateValue,
                                          action: "block",
                                        },
                                  );
                                }
                              }
                            }}
                            onClick={() => {
                              if (blockingDates) {
                                return;
                              }

                              setDatePopup(null);

                              if (cell.isBlocked) {
                                setPendingDateAction((current) =>
                                  current?.dateValue === cell.dateValue &&
                                  current.action === "unblock"
                                    ? null
                                    : {
                                        dateValue: cell.dateValue,
                                        action: "unblock",
                                      },
                                );
                                return;
                              }

                              setPendingDateAction((current) =>
                                current?.dateValue === cell.dateValue &&
                                current.action === "block"
                                  ? null
                                  : {
                                      dateValue: cell.dateValue,
                                      action: "block",
                                    },
                              );
                            }}
                          >
                            {cell.dayNumber}
                            {pendingDateAction?.dateValue === cell.dateValue ? (
                              <div
                                className={styles.inlineConfirm}
                                onClick={(event) => event.stopPropagation()}
                              >
                                <p className={styles.inlineConfirmText}>
                                  {pendingDateAction.action === "unblock"
                                    ? "Unblock?"
                                    : "Block?"}
                                </p>
                                <div className={styles.inlineConfirmActions}>
                                  <button
                                    className={styles.inlineConfirmButton}
                                    type="button"
                                    onClick={() =>
                                      void (pendingDateAction.action ===
                                      "unblock"
                                        ? unblockDate(cell.dateValue)
                                        : blockDate(cell.dateValue))
                                    }
                                  >
                                    Yes
                                  </button>
                                  <button
                                    className={styles.inlineConfirmButtonMuted}
                                    type="button"
                                    onClick={() => setPendingDateAction(null)}
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            ) : null}
                            {datePopup?.dateValue === cell.dateValue ? (
                              <div
                                className={styles.dateWarningPopup}
                                role="alertdialog"
                                aria-live="polite"
                                aria-label="Unable to block date"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <div className={styles.dateWarningPopupHeader}>
                                  <div className="flex items-start gap-1.5">
                                    <Lock size={12} className="text-red-500 mt-0.5" />
                                    <div>
                                      <p className={styles.kicker}>
                                        Unable to block
                                      </p>
                                      <p className={styles.dateWarningPopupTitle}>
                                        Reschedule first
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    className={styles.dateWarningPopupClose}
                                    type="button"
                                    aria-label="Dismiss blocked date message"
                                    onClick={() => setDatePopup(null)}
                                  >
                                    ×
                                  </button>
                                </div>
                                <p className={styles.dateWarningPopupBody}>
                                  {datePopup.message}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        ),
                      )}
                    </div>
                    <div className={styles.monthNavRow}>
                      <button
                        className={styles.monthNavButton}
                        type="button"
                        disabled={!canGoPrevMonth}
                        onClick={() => {
                          if (!monthReferenceDate) {
                            return;
                          }

                          setViewedMonth(
                            getMonthKey(addMonths(monthReferenceDate, -1)),
                          );
                        }}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        className={styles.monthNavButton}
                        type="button"
                        disabled={!canGoNextMonth}
                        onClick={() => {
                          if (!monthReferenceDate) {
                            return;
                          }

                          setViewedMonth(
                            getMonthKey(addMonths(monthReferenceDate, 1)),
                          );
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <article className={styles.itemCard}>
                    <p className={styles.itemTitle}>No weekdays selected yet</p>
                    <p className={styles.itemBody}>
                      Choose your working days on the left to preview the month
                      pattern here.
                    </p>
                  </article>
                )}
              </section>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
