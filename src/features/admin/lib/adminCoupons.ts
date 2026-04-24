export type AdminCouponStatus = 'active' | 'retired';
export type AdminCouponStatusFilter = 'all' | 'active' | 'deleted';
export type AdminCouponDiscountType = 'percentage' | 'flat';

export type AdminCouponListItem = {
  id: string;
  code: string;
  normalized_code: string;
  status: AdminCouponStatus;
  discount_type: AdminCouponDiscountType;
  discount_value: number;
  currency: string | null;
  expires_at: string | null;
  max_redemptions: number | null;
  redemption_count: number;
  created_at: string;
};

export type AdminCouponDetail = AdminCouponListItem & {
  notes: string | null;
  retired_at: string | null;
  updated_at: string;
};

export type AdminCouponFormValues = {
  code: string;
  discount_type: AdminCouponDiscountType;
  discount_value: string;
  currency: string;
  expires_at: string;
  max_redemptions: string;
  notes: string;
};

export type AdminCouponExpiryState = {
  expiryEnabled: boolean;
  selectedDate: string;
  selectedTime: string;
  visibleMonth: string;
};

export type AdminCouponCalendarCell = {
  key: string;
  dateValue: string | null;
  dayNumber: number | null;
  isCurrentMonth: boolean;
  isSelected: boolean;
  isToday: boolean;
};

export type AdminCouponQuickExpiryPreset =
  | 'end_of_today'
  | 'end_of_week'
  | 'end_of_month';

function toVisibleMonth(value: string): string {
  return value.slice(0, 7);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function formatIsoForDateTimeLocal(value: string | null): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 16);
}

export function normalizeAdminCouponCode(value: string): string {
  return value.trim().toUpperCase();
}

export function adminCouponFormValuesFromCoupon(
  coupon: Pick<
    AdminCouponDetail,
    | 'code'
    | 'discount_type'
    | 'discount_value'
    | 'currency'
    | 'expires_at'
    | 'max_redemptions'
    | 'notes'
  >
): AdminCouponFormValues {
  return {
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: String(coupon.discount_value),
    currency: coupon.currency ?? 'INR',
    expires_at: formatIsoForDateTimeLocal(coupon.expires_at),
    max_redemptions:
      typeof coupon.max_redemptions === 'number' ? String(coupon.max_redemptions) : '',
    notes: coupon.notes ?? '',
  };
}

export function getAdminCouponStatusActionLabel(status: AdminCouponStatus): string {
  return status === 'retired' ? 'Restore coupon' : 'Delete coupon';
}

export function getAdminCouponStatusLabel(status: AdminCouponStatus): string {
  return status === 'retired' ? 'Deleted' : 'Active';
}

export function filterAdminCouponsByStatus<T extends { status: AdminCouponStatus }>(
  coupons: readonly T[],
  statusFilter: AdminCouponStatusFilter
): readonly T[] {
  if (statusFilter === 'all') {
    return coupons;
  }

  const status = statusFilter === 'deleted' ? 'retired' : 'active';
  return coupons.filter((coupon) => coupon.status === status);
}

export function formatAdminCouponExpirySummary(params: {
  expiryEnabled: boolean;
  selectedDate: string;
  selectedTime: string;
}): string {
  if (!params.expiryEnabled || !params.selectedDate) {
    return 'No expiry';
  }

  const [year, month, day] = params.selectedDate.split('-').map(Number);
  const [hour = 23, minute = 59] = params.selectedTime
    .split(':')
    .map((value) => Number(value));
  const date = new Date(year, month - 1, day, hour, minute);
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(date)
    .toUpperCase();

  return `Expires on ${dateLabel} at ${timeLabel}`;
}

export function adminCouponExpiryStateFromFormValue(
  expiresAt: string
): AdminCouponExpiryState {
  if (!expiresAt) {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');

    return {
      expiryEnabled: false,
      selectedDate: '',
      selectedTime: '23:59',
      visibleMonth: `${year}-${month}`,
    };
  }

  return {
    expiryEnabled: true,
    selectedDate: expiresAt.slice(0, 10),
    selectedTime: expiresAt.slice(11, 16) || '23:59',
    visibleMonth: toVisibleMonth(expiresAt),
  };
}

export function adminCouponExpiryValueFromState(
  state: Pick<AdminCouponExpiryState, 'expiryEnabled' | 'selectedDate' | 'selectedTime'>
): string {
  if (!state.expiryEnabled || !state.selectedDate) {
    return '';
  }

  return `${state.selectedDate}T${state.selectedTime || '23:59'}`;
}

export function buildAdminCouponCalendarCells(params: {
  visibleMonth: string;
  selectedDate: string;
  todayDate: string;
}): AdminCouponCalendarCell[] {
  const [yearValue, monthValue] = params.visibleMonth.split('-');
  const year = Number(yearValue);
  const monthIndex = Number(monthValue) - 1;
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const totalDays = daysInMonth(year, monthIndex);
  const cells: AdminCouponCalendarCell[] = [];

  for (let index = 0; index < firstDay; index += 1) {
    cells.push({
      key: `empty-${index}`,
      dateValue: null,
      dayNumber: null,
      isCurrentMonth: false,
      isSelected: false,
      isToday: false,
    });
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const dateValue = `${params.visibleMonth}-${String(day).padStart(2, '0')}`;
    cells.push({
      key: dateValue,
      dateValue,
      dayNumber: day,
      isCurrentMonth: true,
      isSelected: dateValue === params.selectedDate,
      isToday: dateValue === params.todayDate,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      key: `empty-tail-${cells.length}`,
      dateValue: null,
      dayNumber: null,
      isCurrentMonth: false,
      isSelected: false,
      isToday: false,
    });
  }

  return cells;
}

export function getAdminCouponQuickExpirySelection(params: {
  preset: AdminCouponQuickExpiryPreset;
  nowDate: string;
}): Pick<AdminCouponExpiryState, 'selectedDate' | 'selectedTime' | 'visibleMonth'> {
  const [yearValue, monthValue, dayValue] = params.nowDate.split('-');
  const year = Number(yearValue);
  const monthIndex = Number(monthValue) - 1;
  const day = Number(dayValue);
  const baseDate = new Date(year, monthIndex, day);

  if (params.preset === 'end_of_today') {
    return {
      selectedDate: params.nowDate,
      selectedTime: '23:59',
      visibleMonth: toVisibleMonth(params.nowDate),
    };
  }

  if (params.preset === 'end_of_week') {
    const offset = 6 - baseDate.getDay();
    const target = new Date(year, monthIndex, day + offset);
    const targetMonth = String(target.getMonth() + 1).padStart(2, '0');
    const targetDay = String(target.getDate()).padStart(2, '0');

    return {
      selectedDate: `${target.getFullYear()}-${targetMonth}-${targetDay}`,
      selectedTime: '23:59',
      visibleMonth: `${target.getFullYear()}-${targetMonth}`,
    };
  }

  const targetDay = String(daysInMonth(year, monthIndex)).padStart(2, '0');

  return {
    selectedDate: `${yearValue}-${monthValue}-${targetDay}`,
    selectedTime: '23:59',
    visibleMonth: `${yearValue}-${monthValue}`,
  };
}
