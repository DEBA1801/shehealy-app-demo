"use client";

import { useEffect, useMemo, useState } from "react";

import styles from "@/src/features/doctor/components/DoctorPortalPage.module.css";
import { DoctorPortalLoadingState } from "@/src/features/doctor/components/DoctorPortalStates";
import type { DoctorAvailabilitySlot } from "@/src/features/doctor/lib/doctorPortal";
import { getClientAccessToken } from "@/src/shared/lib/clientSession";

type DoctorAvailabilityResponse =
  | { slots: DoctorAvailabilitySlot[] }
  | { slot: DoctorAvailabilitySlot }
  | { error: string };

type WeekdayOption = {
  value: number;
  label: string;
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

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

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

function isFullDayBlockedPlaceholder(slot: DoctorAvailabilitySlot): boolean {
  const start = new Date(slot.starts_at);
  const end = new Date(slot.ends_at);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return false;
  }

  return (
    start.getHours() === 0 &&
    start.getMinutes() === 0 &&
    end.getHours() === 23 &&
    end.getMinutes() === 59
  );
}

function combineDateAndTime(dateValue: string, timeValue: string): string {
  return new Date(`${dateValue}T${timeValue}:00`).toISOString();
}

function addMinutesToIso(isoString: string, minutes: number): string {
  return new Date(new Date(isoString).getTime() + minutes * 60_000).toISOString();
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
    new Date(addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES)).getTime() <=
    new Date(windowEnd).getTime()
  ) {
    const slotEnd = addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES);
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

export default function DoctorAvailabilityPage() {
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [blockingDates, setBlockingDates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [slots, setSlots] = useState<DoctorAvailabilitySlot[]>([]);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [scheduleStep, setScheduleStep] = useState<"days" | "time">("days");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("16:00");
  const [viewedMonth, setViewedMonth] = useState("");
  const [pendingDateAction, setPendingDateAction] = useState<{
    dateValue: string;
    action: "block" | "unblock";
  } | null>(null);

  useEffect(() => {
    const today = new Date();
    const nextThirtyDayWindow = new Date(
      today.getTime() + 27 * 24 * 60 * 60 * 1000,
    );
    const initialStart = toLocalDateInputValue(today);
    const initialEnd = toLocalDateInputValue(nextThirtyDayWindow);

    setRangeStart(initialStart);
    setRangeEnd(initialEnd);
    setViewedMonth(getMonthKey(today));
    setInitialized(true);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSlots() {
      setLoading(true);
      setError(null);

      try {
        const accessToken = await getClientAccessToken();

        if (!accessToken) {
          window.location.href = "/auth?type=doctor&next=%2Fdoctor%2Favailability";
          return;
        }

        const response = await fetch("/api/doctor/availability", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        const data = (await response.json()) as DoctorAvailabilityResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !("slots" in data)) {
          throw new Error(
            "error" in data ? data.error : "Failed to load availability.",
          );
        }

        setSlots(data.slots);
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
  }, []);

  const availableSlots = useMemo(
    () => slots.filter((slot) => slot.status === "available"),
    [slots],
  );
  const blockedSlots = useMemo(
    () => slots.filter((slot) => slot.status === "blocked"),
    [slots],
  );
  const blockedDateLabels = useMemo(
    () =>
      [
        ...new Set(blockedSlots.map((slot) => getLocalDateKeyFromIso(slot.starts_at))),
      ].sort(),
    [blockedSlots],
  );
  const blockedDateSet = useMemo(
    () => new Set(blockedDateLabels),
    [blockedDateLabels],
  );
  const slotsByDate = useMemo(() => {
    const grouped = new Map<string, DoctorAvailabilitySlot[]>();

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
    [selectedWeekdays, monthReferenceDate, rangeStart, rangeEnd, blockedDateSet],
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

  async function withDoctorSession<T>(
    callback: (accessToken: string) => Promise<T>,
  ): Promise<T> {
    const accessToken = await getClientAccessToken();

    if (!accessToken) {
      window.location.href = "/auth?type=doctor&next=%2Fdoctor%2Favailability";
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
  ): Promise<DoctorAvailabilitySlot[]> {
    if (payloads.length === 0) {
      return [];
    }

    const createdSlots = await Promise.all(
      payloads.map(async (payload) => {
        const response = await fetch("/api/doctor/availability", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        });

        const data = (await response.json()) as DoctorAvailabilityResponse;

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

  async function createSlots(
    payloads: Array<{
      starts_at: string;
      ends_at: string;
      mode: "video";
      status?: "available" | "blocked";
      location_label: string;
      meeting_provider: null;
    }>,
  ): Promise<DoctorAvailabilitySlot[]> {
    return withDoctorSession((accessToken) =>
      createSlotsWithAccessToken(accessToken, payloads),
    );
  }

  async function patchSlotStatus(
    accessToken: string,
    slotId: string,
    status: "available" | "blocked" | "cancelled",
  ): Promise<DoctorAvailabilitySlot> {
    const response = await fetch(`/api/doctor/availability/${slotId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ status }),
    });

    const data = (await response.json()) as DoctorAvailabilityResponse;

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
    setError(null);
    setInfo(null);

    try {
      if (selectedWeekdays.length === 0) {
        throw new Error("Select at least one day of the week.");
      }

      if (!rangeStart || !rangeEnd) {
        throw new Error("Choose both a start date and an end date.");
      }

      if (rangeStart > rangeEnd) {
        throw new Error("The end date must be after the start date.");
      }

      if (!startTime || !endTime || startTime >= endTime) {
        throw new Error("Choose a valid time window.");
      }

      const payloads: Array<{
        starts_at: string;
        ends_at: string;
        mode: "video";
        location_label: string;
        meeting_provider: null;
      }> = [];

      const currentDate = new Date(`${rangeStart}T00:00:00`);
      const lastDate = new Date(`${rangeEnd}T00:00:00`);

      while (currentDate <= lastDate) {
        const dayValue = currentDate.getDay();
        const dateValue = toLocalDateInputValue(currentDate);

        if (selectedWeekdays.includes(dayValue)) {
          const dayWindowStart = combineDateAndTime(dateValue, startTime);
          const dayWindowEnd = combineDateAndTime(dateValue, endTime);
          let slotStart = dayWindowStart;

          while (
            new Date(addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES)).getTime() <=
            new Date(dayWindowEnd).getTime()
          ) {
            payloads.push({
              starts_at: slotStart,
              ends_at: addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES),
              mode: DEFAULT_CONSULTATION_MODE,
              location_label: DEFAULT_LOCATION_LABEL,
              meeting_provider: null,
            });

            slotStart = addMinutesToIso(slotStart, CONSULTATION_SLOT_DURATION_MINUTES);
          }
        }

        currentDate.setDate(currentDate.getDate() + 1);
      }

      if (payloads.length === 0) {
        throw new Error("No full 60-minute consultation slots fit inside this schedule.");
      }

      const createdSlots = await createSlots(payloads);

      setSlots((current) =>
        [...current, ...createdSlots].sort((left, right) =>
          left.starts_at.localeCompare(right.starts_at),
        ),
      );
      setInfo(
        `Added ${createdSlots.length} 60-minute availability slot${createdSlots.length === 1 ? "" : "s"}.`,
      );
      setPendingDateAction(null);
    } catch (caughtError) {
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
    setInfo(null);

    try {
      const dateSlots = slotsByDate.get(dateValue) ?? [];
      const blockedSlotsOnDate = dateSlots.filter(
        (slot) => slot.status === "blocked",
      );

      const updatedSlots = await withDoctorSession(async (accessToken) =>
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
          .map((slot) => updatedSlots.find((updated) => updated.id === slot.id) ?? slot)
          .filter((slot) => slot.status !== "cancelled")
          .sort((left, right) => left.starts_at.localeCompare(right.starts_at)),
      );
      setPendingDateAction(null);
      setInfo(`Unblocked ${formatDateOnly(dateValue)}.`);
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
    setInfo(null);

    try {
      const dateSlots = slotsByDate.get(dateValue) ?? [];

      const availableSlotsOnDate = dateSlots.filter(
        (slot) => slot.status === "available",
      );
      const needsBlockedEntry = dateSlots.length === 0;

      const { updatedSlots, createdSlots } = await withDoctorSession(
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
        const nextSlots = current.map((slot) => updatedMap.get(slot.id) ?? slot);
        return [...nextSlots, ...createdSlots].sort((left, right) =>
          left.starts_at.localeCompare(right.starts_at),
        );
      });
      setPendingDateAction(null);
      setInfo(`Blocked ${formatDateOnly(dateValue)}.`);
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

  async function updateSlotStatus(
    slotId: string,
    status: "available" | "blocked" | "cancelled",
  ) {
    setError(null);
    setInfo(null);
    setPendingDateAction(null);

    try {
      await withDoctorSession(async (accessToken) => {
        const slot = await patchSlotStatus(accessToken, slotId, status);
        setSlots((current) =>
          current.map((entry) => (entry.id === slotId ? slot : entry)),
        );
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while updating the slot.",
      );
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Availability</p>
            <h1 className={styles.title}>
              Set weekly hours and block off dates
            </h1>
            <p className={styles.body}>
              Choose the days and time window when you want to be bookable, then
              block specific dates when you will not be available.
            </p>
          </div>
        </section>

        {!initialized || loading ? (
          <DoctorPortalLoadingState
            metricCount={0}
            panelCount={3}
            title="Loading availability"
            body="Pulling together your consultation schedule."
          />
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Availability issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && info ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Availability updated</h2>
            <p className={styles.sectionBody}>{info}</p>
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

                <div className={styles.sectionBody}>
                  Pick the weekdays when you usually want to accept
                  consultations.
                </div>

                <div className={styles.calendarCard}>
                  <div className={styles.weekdayPillGrid}>
                    {WEEKDAY_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        className={`${styles.weekdaySelectPill} ${
                          selectedWeekdays.includes(option.value)
                            ? styles.weekdaySelectPillActive
                            : ""
                        }`.trim()}
                        type="button"
                        onClick={() => toggleWeekday(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.inlineActions}>
                  <button
                    className={styles.primaryButton}
                    type="button"
                    disabled={selectedWeekdays.length === 0}
                    onClick={() => setScheduleStep("time")}
                  >
                    Continue to time slots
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
                      Selected days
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
                      <input
                        className={styles.input}
                        type="time"
                        value={startTime}
                        onChange={(event) => setStartTime(event.target.value)}
                      />
                    </label>
                    <label className={styles.fieldStack}>
                      <span className={styles.inputLabel}>End time</span>
                      <input
                        className={styles.input}
                        type="time"
                        value={endTime}
                        onChange={(event) => setEndTime(event.target.value)}
                      />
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
                            {slot.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className={styles.sectionBody}>
                        Pick a valid daily window with at least one full 60-minute consultation.
                      </p>
                    )}
                  </div>

                  <div className={styles.infoBanner}>
                    Consultations will be online through SheHealy. Meeting
                    details will be handled by the platform when Google Meet or
                    Zoom is finalized. Availability will be generated as
                    60-minute consultation slots for the next 30 days.
                  </div>

                  <div className={styles.inlineActions}>
                    <button
                      className={styles.secondaryButton}
                      type="button"
                      onClick={() => setScheduleStep("days")}
                    >
                      Back to days
                    </button>
                    <button
                      className={styles.primaryButton}
                      type="submit"
                      disabled={savingAvailability}
                    >
                      {savingAvailability
                        ? "Saving schedule..."
                        : "Create availability"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Block dates</p>
                  <h2 className={styles.sectionTitle}>Blocked dates chosen</h2>
                </div>
              </div>

              {blockedDateLabels.length > 0 ? (
                <div className={styles.tagRow}>
                  {blockedDateLabels.map((dateValue) => (
                    <span key={dateValue} className={styles.tag}>
                      {formatDateOnly(dateValue)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className={styles.sectionBody}>
                  Click a date in the month reference calendar to block it. Click a red
                  blocked date again to unblock it.
                </p>
              )}
            </section>
            </div>

            <div className={styles.availabilitySide}>
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.kicker}>Upcoming availability</p>
                  <h2 className={styles.sectionTitle}>Month reference</h2>
                </div>
              </div>

              {selectedWeekdays.length > 0 ? (
                <div className={styles.calendarCard}>
                  <div className={styles.monthHeaderRow}>
                    <p className={styles.itemTitle}>{monthTitle}</p>
                    <p className={styles.itemMeta}>
                      Click a date to block it. Click a red date again to unblock it.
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
                        <div key={cell.key} className={styles.monthDayEmpty} />
                      ) : (
                        <div
                          key={cell.key}
                          className={`${styles.monthDayCell} ${
                            cell.isBlocked ? styles.monthDayCellBlocked : ""
                          } ${
                            cell.isAvailable ? styles.monthDayCellActive : ""
                          }`.trim()}
                          onClick={() => {
                            if (blockingDates) {
                              return;
                            }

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
                                    void (pendingDateAction.action === "unblock"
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
                      ←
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
                      →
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

            {availableSlots.length > 0 ? (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Bookable slots</p>
                    <h2 className={styles.sectionTitle}>Upcoming 60-minute consultations</h2>
                  </div>
                </div>

                <div className={styles.stack}>
                  {availableSlots.slice(0, 12).map((slot) => (
                    <article key={slot.id} className={styles.itemCard}>
                      <div className={styles.itemTop}>
                        <div>
                          <h3 className={styles.itemTitle}>{formatDateTime(slot.starts_at)}</h3>
                          <p className={styles.itemMeta}>
                            {formatTimeOnly(slot.starts_at)} - {formatTimeOnly(slot.ends_at)} •{" "}
                            60 minutes • {slot.mode}
                          </p>
                        </div>
                        <button
                          className={styles.secondaryButton}
                          type="button"
                          onClick={() => void updateSlotStatus(slot.id, "cancelled")}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {blockedSlots.length > 0 ? (
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.kicker}>Blocked entries</p>
                    <h2 className={styles.sectionTitle}>Unavailable dates</h2>
                  </div>
                </div>

                <div className={styles.stack}>
                  {blockedSlots.map((slot) => (
                    <article key={slot.id} className={styles.itemCard}>
                      <div className={styles.itemTop}>
                        <div>
                          <h3 className={styles.itemTitle}>
                            {formatDateTime(slot.starts_at)}
                          </h3>
                          <p className={styles.itemMeta}>
                            Until {formatDateTime(slot.ends_at)} • {slot.status}
                          </p>
                        </div>
                        <button
                          className={styles.secondaryButton}
                          type="button"
                          onClick={() =>
                            void updateSlotStatus(
                              slot.id,
                              isFullDayBlockedPlaceholder(slot)
                                ? "cancelled"
                                : "available",
                            )
                          }
                        >
                          Unblock
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
