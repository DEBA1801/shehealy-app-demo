export const BOOKABLE_SLOT_WINDOW_DAYS = 90;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export type BookableSlotWindow = {
  startsAtIso: string;
  endsAtIso: string;
  startsAtMs: number;
  endsAtMs: number;
};

export function getBookableSlotWindow(now = new Date()): BookableSlotWindow {
  const startsAtMs = now.getTime();
  const endsAtMs = startsAtMs + BOOKABLE_SLOT_WINDOW_DAYS * DAY_IN_MS;

  return {
    startsAtIso: new Date(startsAtMs).toISOString(),
    endsAtIso: new Date(endsAtMs).toISOString(),
    startsAtMs,
    endsAtMs,
  };
}

export function isWithinBookableSlotWindow(
  startsAt: string,
  window: Pick<BookableSlotWindow, 'startsAtMs' | 'endsAtMs'>
): boolean {
  const startsAtMs = Date.parse(startsAt);

  return (
    Number.isFinite(startsAtMs) &&
    startsAtMs >= window.startsAtMs &&
    startsAtMs <= window.endsAtMs
  );
}
