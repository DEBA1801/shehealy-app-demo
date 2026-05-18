"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FileCheck2,
  Landmark,
  MoreHorizontal,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  WalletCards,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";
import type {
  AdminDoctorBankAccountDetails,
  AdminDoctorMonthlyEarningsResponse,
  AdminDoctorMonthlyEarningsRow,
  AdminDoctorPayoutBatch,
  AdminDoctorPayoutBatchDetail,
  AdminDoctorPayoutEligibleResponse,
  AdminDoctorPayoutListResponse,
  AdminDoctorPayoutListStatus,
} from "@/src/features/admin/lib/adminDoctorPayouts";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminDoctors";

type AdminPaymentsPageProps = {
  initialPayouts?: AdminDoctorPayoutListResponse | null;
};

type PayoutCreateResponse =
  | { success: true; payout: AdminDoctorPayoutBatchDetail }
  | { error: string };

type PayoutUpdateResponse =
  | { success: true; payout: AdminDoctorPayoutBatchDetail }
  | { error: string };

type PayoutListFetchResponse =
  | AdminDoctorPayoutListResponse
  | { error: string };
type MonthlyEarningsFetchResponse =
  | AdminDoctorMonthlyEarningsResponse
  | { error: string };

type PaymentsView = "overview" | "earnings" | "payouts";
type SortKey =
  | "doctor"
  | "consultations"
  | "gross"
  | "platformFee"
  | "net"
  | "status";
type SortDirection = "asc" | "desc";

type PayoutActionMenuPosition = {
  top: number;
  left: number;
};

const STATUS_FILTERS: AdminDoctorPayoutListStatus[] = [
  "all",
  "pending_transfer",
  "paid",
  "cancelled",
  "draft",
];

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const PAGE_SIZE = 10;
const CHART_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#64748b"];
const CHART_TOOLTIP_CONTENT_STYLE = {
  background: "rgba(15, 10, 24, 0.98)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "12px",
  boxShadow: "0 18px 48px rgba(0, 0, 0, 0.28)",
  color: "#ffffff",
} as const;
const CHART_TOOLTIP_LABEL_STYLE = { color: "#ffffff" } as const;
const CHART_TOOLTIP_ITEM_STYLE = {
  color: "rgba(255, 255, 255, 0.82)",
} as const;
const CHART_TOOLTIP_WRAPPER_STYLE = { outline: "none" } as const;
const CHART_HOVER_CURSOR_STYLE = {
  stroke: "rgba(174, 135, 239, 0.3)",
  strokeWidth: 1,
  fill: "rgba(174, 135, 239, 0.06)",
} as const;
const CHART_ACTIVE_DOT_STYLE = {
  r: 5,
  fill: "#120b1f",
  strokeWidth: 2,
} as const;
const PAYOUT_ACTION_MENU_WIDTH = 220;
const PAYOUT_ACTION_MENU_ESTIMATED_HEIGHT = 112;
const PAYOUT_ACTION_MENU_GAP = 8;
const PAYOUT_ACTION_MENU_VIEWPORT_PADDING = 16;

const EMPTY_PAYOUTS: AdminDoctorPayoutListResponse = {
  items: [],
  summary: {
    gross_collected_subunits: 0,
    service_charge_subunits: 0,
    doctor_payout_subunits: 0,
    payment_count: 0,
  },
  page: 1,
  limit: 20,
  total: 0,
  has_more: false,
  status: "all",
};

const EMPTY_MONTHLY_EARNINGS: AdminDoctorMonthlyEarningsResponse = {
  range: {
    from: "",
    to: "",
    label: "This month",
  },
  rows: [],
  summary: {
    gross_collected_subunits: 0,
    service_charge_subunits: 0,
    doctor_payout_subunits: 0,
    payment_count: 0,
    doctor_count: 0,
    net_receivable_subunits: 0,
  },
};

function formatMoneySubunits(amountSubunits: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amountSubunits / 100);
  } catch {
    return `${currency} ${(amountSubunits / 100).toFixed(0)}`;
  }
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ");
}

function escapeCsvCell(value: string | number): string {
  const cell = String(value);
  return /[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

function toOptionalIsoDate(value: string): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function toDatetimeLocalValue(date = new Date()): string {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toMonthInputValue(date = new Date()): string {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 7);
}

function monthInputValueToDate(value: string): Date {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) {
    return new Date();
  }

  return new Date(year, month - 1, 1);
}

function formatMonthInputLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(monthInputValueToDate(value));
}

function toDatetimeLocalValueFromIso(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? toDatetimeLocalValue(date) : "";
}

function getDoctorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "DR";
}

function bankSummary(bank: AdminDoctorBankAccountDetails | null): string {
  if (!bank?.saved) {
    return "Bank details not saved";
  }

  return `${bank.bank_name} / ${bank.ifsc_code} / ${bank.account_number_last4}`;
}

function buildPayoutsQuery(params: {
  status: AdminDoctorPayoutListStatus;
  page: number;
}): string {
  const query = new URLSearchParams({
    status: params.status,
    page: String(params.page),
    limit: "20",
  });

  return query.toString();
}

function buildMonthlyEarningsQuery(month: string): string {
  return new URLSearchParams({ month }).toString();
}

function getMonthlyStatusClass(
  status: AdminDoctorMonthlyEarningsRow["status"],
): string {
  switch (status) {
    case "paid":
      return styles.paymentBadgePaid;
    case "ready_for_payout":
      return styles.paymentBadgePending;
    case "partially_batched":
      return styles.paymentBadgeProcessing;
    case "payout_created":
    default:
      return styles.paymentBadgeOnHold;
  }
}

function getBatchStatusClass(status: AdminDoctorPayoutBatch["status"]): string {
  switch (status) {
    case "paid":
      return styles.paymentBadgePaid;
    case "pending_transfer":
      return styles.paymentBadgeProcessing;
    case "cancelled":
      return styles.paymentBadgeFailed;
    case "draft":
    default:
      return styles.paymentBadgeOnHold;
  }
}

function formatMonthlyStatus(
  status: AdminDoctorMonthlyEarningsRow["status"],
): string {
  switch (status) {
    case "ready_for_payout":
      return "Pending";
    case "partially_batched":
      return "Processing";
    case "payout_created":
      return "On Hold";
    case "paid":
      return "Paid";
    default:
      return formatStatus(status);
  }
}

function getRowSpecialization(row: AdminDoctorMonthlyEarningsRow): string {
  return row.last_payout ? "Verified doctor" : "Specialization pending";
}

function getTrendValue(current: number, comparison: number): string {
  if (comparison <= 0) {
    return current > 0 ? "+100%" : "0%";
  }

  const trend = ((current - comparison) / comparison) * 100;
  return `${trend >= 0 ? "+" : ""}${trend.toFixed(1)}%`;
}

function compareRows(
  left: AdminDoctorMonthlyEarningsRow,
  right: AdminDoctorMonthlyEarningsRow,
  key: SortKey,
  direction: SortDirection,
): number {
  const multiplier = direction === "asc" ? 1 : -1;

  switch (key) {
    case "doctor":
      return left.doctor_name.localeCompare(right.doctor_name) * multiplier;
    case "consultations":
      return (left.consultation_count - right.consultation_count) * multiplier;
    case "gross":
      return (
        (left.gross_collected_subunits - right.gross_collected_subunits) *
        multiplier
      );
    case "platformFee":
      return (
        (left.service_charge_subunits - right.service_charge_subunits) *
        multiplier
      );
    case "net":
      return (
        (left.net_payable_subunits - right.net_payable_subunits) * multiplier
      );
    case "status":
      return (
        formatMonthlyStatus(left.status).localeCompare(
          formatMonthlyStatus(right.status),
        ) * multiplier
      );
    default:
      return 0;
  }
}

function PaymentsSkeleton() {
  return (
    <div className={styles.paymentSkeletonStack} aria-label="Loading payments">
      <div
        className={`${styles.paymentSkeletonCard} ${styles.skeletonShimmer}`}
      />
      <div
        className={`${styles.paymentSkeletonCard} ${styles.skeletonShimmer}`}
      />
      <div
        className={`${styles.paymentSkeletonTable} ${styles.skeletonShimmer}`}
      />
    </div>
  );
}

function PaymentsEmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className={styles.paymentEmptyState}>
      <div className={styles.paymentEmptyIcon}>
        <WalletCards size={22} />
      </div>
      <div>
        <p className={styles.noticeTitle}>{title}</p>
        <p className={styles.helperText}>{body}</p>
      </div>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onAction}
      >
        {actionLabel}
      </button>
    </div>
  );
}

function PaymentStatusBadge({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <span className={`${styles.paymentStatusBadge} ${className}`.trim()}>
      {label}
    </span>
  );
}

export default function AdminPaymentsPage({
  initialPayouts = null,
}: AdminPaymentsPageProps) {
  const [activeView, setActiveView] = useState<PaymentsView>("overview");
  const [selectedMonth, setSelectedMonth] = useState(toMonthInputValue());
  const [status, setStatus] = useState<AdminDoctorPayoutListStatus>("all");
  const [page, setPage] = useState(1);
  const [tablePage, setTablePage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [doctorStatusFilter, setDoctorStatusFilter] = useState("all");
  const [specialtyFilter, setSpecialtyFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("gross");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<Set<string>>(
    new Set(),
  );
  const [reviewDoctor, setReviewDoctor] =
    useState<AdminDoctorMonthlyEarningsRow | null>(null);
  const [payoutReviewOpen, setPayoutReviewOpen] = useState(false);
  const [monthlyActionMenuDoctorId, setMonthlyActionMenuDoctorId] = useState<
    string | null
  >(null);
  const [actionMenuPayoutId, setActionMenuPayoutId] = useState<string | null>(
    null,
  );
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuPopupRef = useRef<HTMLDivElement | null>(null);
  const [actionMenuPosition, setActionMenuPosition] =
    useState<PayoutActionMenuPosition | null>(null);
  const [monthlyEarnings, setMonthlyEarnings] =
    useState<AdminDoctorMonthlyEarningsResponse>(EMPTY_MONTHLY_EARNINGS);
  const [payouts, setPayouts] = useState<AdminDoctorPayoutListResponse>(
    initialPayouts ?? EMPTY_PAYOUTS,
  );
  const [loading, setLoading] = useState(!initialPayouts);
  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [selectedPayout, setSelectedPayout] =
    useState<AdminDoctorPayoutBatchDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [doctorUserId, setDoctorUserId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [eligiblePreview, setEligiblePreview] =
    useState<AdminDoctorPayoutEligibleResponse | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [transferReference, setTransferReference] = useState("");
  const [paidAt, setPaidAt] = useState(toDatetimeLocalValue());
  const [cancelReason, setCancelReason] = useState("");
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(
    monthInputValueToDate(selectedMonth).getFullYear(),
  );

  const nextPath = "/admin?workspace=payments";
  const currentMonth = toMonthInputValue();
  const activeActionMenuId = monthlyActionMenuDoctorId ?? actionMenuPayoutId;
  const payoutsQuery = useMemo(
    () => buildPayoutsQuery({ status, page }),
    [status, page],
  );
  const monthlyEarningsQuery = useMemo(
    () => buildMonthlyEarningsQuery(selectedMonth),
    [selectedMonth],
  );

  const failedPayouts = useMemo(
    () => payouts.items.filter((payout) => payout.status === "cancelled"),
    [payouts.items],
  );

  const processingPayouts = useMemo(
    () =>
      payouts.items.filter((payout) => payout.status === "pending_transfer"),
    [payouts.items],
  );

  const completedPayouts = useMemo(
    () => payouts.items.filter((payout) => payout.status === "paid"),
    [payouts.items],
  );

  const specialtyOptions = useMemo(
    () => [
      "all",
      ...new Set(monthlyEarnings.rows.map((row) => getRowSpecialization(row))),
    ],
    [monthlyEarnings.rows],
  );

  const filteredRows = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return monthlyEarnings.rows
      .filter((row) => {
        const matchesSearch =
          !normalizedSearch ||
          row.doctor_name.toLowerCase().includes(normalizedSearch) ||
          row.doctor_user_id.toLowerCase().includes(normalizedSearch);
        const matchesStatus =
          doctorStatusFilter === "all" || row.status === doctorStatusFilter;
        const matchesSpecialty =
          specialtyFilter === "all" ||
          getRowSpecialization(row) === specialtyFilter;

        return matchesSearch && matchesStatus && matchesSpecialty;
      })
      .sort((left, right) => compareRows(left, right, sortKey, sortDirection));
  }, [
    doctorStatusFilter,
    monthlyEarnings.rows,
    searchTerm,
    sortDirection,
    sortKey,
    specialtyFilter,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const visibleRows = filteredRows.slice(
    (tablePage - 1) * PAGE_SIZE,
    tablePage * PAGE_SIZE,
  );
  const selectedRows = monthlyEarnings.rows.filter((row) =>
    selectedDoctorIds.has(row.doctor_user_id),
  );
  const selectedTotal = selectedRows.reduce(
    (total, row) => total + row.net_receivable_subunits,
    0,
  );

  const chartData = useMemo(() => {
    const topDoctors = monthlyEarnings.rows.slice(0, 6);

    return {
      revenueVsPayouts: [
        {
          label: monthlyEarnings.range.label,
          revenue: monthlyEarnings.summary.gross_collected_subunits / 100,
          payouts: monthlyEarnings.summary.doctor_payout_subunits / 100,
        },
      ],
      monthlyRevenue: [
        {
          label: monthlyEarnings.range.label,
          revenue: monthlyEarnings.summary.gross_collected_subunits / 100,
        },
      ],
      paymentSplit: [
        {
          name: "Doctor payouts",
          value: monthlyEarnings.summary.doctor_payout_subunits,
        },
        {
          name: "Platform earnings",
          value: monthlyEarnings.summary.service_charge_subunits,
        },
        {
          name: "Pending settlements",
          value: monthlyEarnings.summary.net_receivable_subunits,
        },
      ].filter((entry) => entry.value > 0),
      topDoctors: topDoctors.map((row) => ({
        name: row.doctor_name,
        value: row.gross_collected_subunits / 100,
      })),
    };
  }, [monthlyEarnings]);

  const updateActionMenuPosition = useCallback(() => {
    const trigger = actionMenuRef.current;

    if (!trigger) {
      setActionMenuPosition(null);
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth =
      actionMenuPopupRef.current?.offsetWidth ?? PAYOUT_ACTION_MENU_WIDTH;
    const menuHeight =
      actionMenuPopupRef.current?.offsetHeight ??
      PAYOUT_ACTION_MENU_ESTIMATED_HEIGHT;
    const maxLeft =
      window.innerWidth - menuWidth - PAYOUT_ACTION_MENU_VIEWPORT_PADDING;
    const maxTop =
      window.innerHeight - menuHeight - PAYOUT_ACTION_MENU_VIEWPORT_PADDING;
    const belowTop = triggerRect.bottom + PAYOUT_ACTION_MENU_GAP;
    const aboveTop = triggerRect.top - menuHeight - PAYOUT_ACTION_MENU_GAP;
    const shouldOpenAbove =
      belowTop + menuHeight >
        window.innerHeight - PAYOUT_ACTION_MENU_VIEWPORT_PADDING &&
      aboveTop >= PAYOUT_ACTION_MENU_VIEWPORT_PADDING;
    const nextPosition = {
      top: Math.max(
        PAYOUT_ACTION_MENU_VIEWPORT_PADDING,
        Math.min(shouldOpenAbove ? aboveTop : belowTop, maxTop),
      ),
      left: Math.max(
        PAYOUT_ACTION_MENU_VIEWPORT_PADDING,
        Math.min(triggerRect.right - menuWidth, maxLeft),
      ),
    };

    setActionMenuPosition((current) => {
      if (
        current &&
        current.top === nextPosition.top &&
        current.left === nextPosition.left
      ) {
        return current;
      }

      return nextPosition;
    });
  }, []);

  async function refreshMonthlyEarnings() {
    setMonthlyLoading(true);
    setMonthlyError(null);
    setActionNotice(null);

    try {
      const data = await adminFetchJson<MonthlyEarningsFetchResponse>(
        `/api/admin/doctor-payouts/monthly?${monthlyEarningsQuery}`,
        {
          method: "GET",
          nextPath,
        },
      );

      if ("error" in data) {
        throw new Error(
          data.error || "Failed to load monthly doctor earnings.",
        );
      }

      setMonthlyEarnings(data);
      setFromDate(toDatetimeLocalValueFromIso(data.range.from));
      setToDate(toDatetimeLocalValueFromIso(data.range.to));
      setSelectedDoctorIds(new Set());
      setTablePage(1);
    } catch (nextError) {
      setMonthlyError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to load monthly doctor earnings.",
      );
    } finally {
      setMonthlyLoading(false);
    }
  }

  async function refreshPayouts() {
    setLoading(true);
    setError(null);
    setActionNotice(null);

    try {
      const data = await adminFetchJson<PayoutListFetchResponse>(
        `/api/admin/doctor-payouts?${payoutsQuery}`,
        {
          method: "GET",
          nextPath,
        },
      );

      if ("error" in data) {
        throw new Error(data.error || "Failed to load doctor payouts.");
      }

      setPayouts(data);
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to load doctor payouts.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (
      initialPayouts &&
      status === initialPayouts.status &&
      page === initialPayouts.page
    ) {
      return;
    }

    void refreshPayouts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payoutsQuery]);

  useEffect(() => {
    void refreshMonthlyEarnings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthlyEarningsQuery]);

  useEffect(() => {
    setPickerYear(monthInputValueToDate(selectedMonth).getFullYear());
  }, [selectedMonth]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;

      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(target) &&
        !actionMenuPopupRef.current?.contains(target)
      ) {
        setMonthlyActionMenuDoctorId(null);
        setActionMenuPayoutId(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useLayoutEffect(() => {
    if (!activeActionMenuId) {
      setActionMenuPosition(null);
      return;
    }

    updateActionMenuPosition();
  }, [activeActionMenuId, updateActionMenuPosition]);

  useEffect(() => {
    if (!activeActionMenuId) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMonthlyActionMenuDoctorId(null);
        setActionMenuPayoutId(null);
      }
    }

    updateActionMenuPosition();
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updateActionMenuPosition);
    window.addEventListener("scroll", updateActionMenuPosition, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updateActionMenuPosition);
      window.removeEventListener("scroll", updateActionMenuPosition, true);
    };
  }, [activeActionMenuId, updateActionMenuPosition]);

  async function loadPayoutDetail(payoutId: string) {
    setDetailLoading(true);
    setActionError(null);

    try {
      const data = await adminFetchJson<
        AdminDoctorPayoutBatchDetail | { error: string }
      >(`/api/admin/doctor-payouts/${payoutId}`, {
        method: "GET",
        nextPath,
      });

      if ("error" in data) {
        throw new Error(data.error || "Failed to load payout details.");
      }

      setSelectedPayout(data);
      setTransferReference(data.transfer_reference ?? "");
      setPaidAt(toDatetimeLocalValue());
      setCancelReason("");
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to load payout details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function previewEligiblePayments(doctorId = doctorUserId.trim()) {
    const trimmedDoctorUserId = doctorId.trim();

    if (!trimmedDoctorUserId) {
      setActionError(
        "Enter a doctor user ID before previewing eligible payments.",
      );
      return null;
    }

    const query = new URLSearchParams({ doctor_user_id: trimmedDoctorUserId });
    const fromIso = toOptionalIsoDate(fromDate);
    const toIso = toOptionalIsoDate(toDate);

    if (fromIso) {
      query.set("from", fromIso);
    }

    if (toIso) {
      query.set("to", toIso);
    }

    setCreateLoading(true);
    setActionError(null);

    try {
      const data = await adminFetchJson<
        AdminDoctorPayoutEligibleResponse | { error: string }
      >(`/api/admin/doctor-payouts/eligible?${query.toString()}`, {
        method: "GET",
        nextPath,
      });

      if ("error" in data) {
        throw new Error(data.error || "Failed to preview eligible payments.");
      }

      setEligiblePreview(data);
      return data;
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to preview eligible payments.",
      );
      return null;
    } finally {
      setCreateLoading(false);
    }
  }

  async function createPayoutBatch() {
    const trimmedDoctorUserId = doctorUserId.trim();

    if (!trimmedDoctorUserId) {
      setActionError("Enter a doctor user ID before creating a payout batch.");
      return;
    }

    setCreateLoading(true);
    setActionError(null);

    try {
      const data = await adminFetchJson<PayoutCreateResponse>(
        "/api/admin/doctor-payouts",
        {
          method: "POST",
          nextPath,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doctor_user_id: trimmedDoctorUserId,
            from: toOptionalIsoDate(fromDate),
            to: toOptionalIsoDate(toDate),
            admin_notes: adminNotes.trim() || null,
          }),
        },
      );

      if ("error" in data) {
        throw new Error(data.error || "Failed to create payout batch.");
      }

      setSelectedPayout(data.payout);
      setEligiblePreview(null);
      setAdminNotes("");
      await refreshPayouts();
      await refreshMonthlyEarnings();
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to create payout batch.",
      );
    } finally {
      setCreateLoading(false);
    }
  }

  async function createPaymentOrderRequest(
    row: AdminDoctorMonthlyEarningsRow,
  ): Promise<AdminDoctorPayoutBatchDetail> {
    if (row.net_receivable_subunits <= 0) {
      throw new Error(
        "This doctor has no unbatched net receivables for the month.",
      );
    }

    const data = await adminFetchJson<PayoutCreateResponse>(
      "/api/admin/doctor-payouts",
      {
        method: "POST",
        nextPath,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_user_id: row.doctor_user_id,
          from: monthlyEarnings.range.from,
          to: monthlyEarnings.range.to,
          admin_notes: `Monthly payout order for ${monthlyEarnings.range.label}`,
        }),
      },
    );

    if ("error" in data) {
      throw new Error(data.error || "Failed to create payment order.");
    }

    return data.payout;
  }

  async function createPaymentOrderForDoctor(
    row: AdminDoctorMonthlyEarningsRow,
  ) {
    setMonthlyActionMenuDoctorId(null);
    setActionMenuPayoutId(null);
    setCreateLoading(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const payout = await createPaymentOrderRequest(row);
      setSelectedPayout(payout);
      setReviewDoctor(null);
      setPayoutReviewOpen(true);
      setActiveView("payouts");
      setTransferReference(payout.transfer_reference ?? "");
      setPaidAt(toDatetimeLocalValue());
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        "Payment order created. Complete the bank transfer, then mark it paid.",
      );
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to create payment order.",
      );
    } finally {
      setCreateLoading(false);
    }
  }

  function exportSelectedRowsCsv() {
    if (selectedRows.length === 0) {
      setActionError("Select at least one doctor before exporting CSV.");
      return;
    }

    setActionError(null);
    setActionNotice(null);

    const rows = [
      [
        "Doctor",
        "Doctor user ID",
        "Specialization",
        "Consultations",
        "Gross earning",
        "SheHealy charges",
        "Net payable",
        "Net receivable",
        "Status",
        "Last payout",
        "Month",
      ],
      ...selectedRows.map((row) => [
        row.doctor_name,
        row.doctor_user_id,
        getRowSpecialization(row),
        row.consultation_count,
        (row.gross_collected_subunits / 100).toFixed(2),
        (row.service_charge_subunits / 100).toFixed(2),
        (row.net_payable_subunits / 100).toFixed(2),
        (row.net_receivable_subunits / 100).toFixed(2),
        formatMonthlyStatus(row.status),
        row.last_payout
          ? `${formatStatus(row.last_payout.status)} ${formatAdminDateTime(
              row.last_payout.paid_at ?? row.last_payout.created_at,
            )}`
          : "No payout yet",
        monthlyEarnings.range.label,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `shehealy-payouts-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setActionNotice(`Exported ${selectedRows.length} selected doctor rows.`);
  }

  async function createPaymentOrdersForSelectedRows(actionLabel: string) {
    const readyRows = selectedRows.filter(
      (row) => row.net_receivable_subunits > 0,
    );

    if (selectedRows.length === 0) {
      setActionError("Select at least one doctor first.");
      return;
    }

    if (readyRows.length === 0) {
      setActionError("Selected doctors do not have unbatched net receivables.");
      return;
    }

    setCreateLoading(true);
    setActionError(null);
    setActionNotice(null);

    const createdPayouts: AdminDoctorPayoutBatchDetail[] = [];
    const failedRows: string[] = [];

    try {
      for (const row of readyRows) {
        try {
          const payout = await createPaymentOrderRequest(row);
          createdPayouts.push(payout);
        } catch (nextError) {
          failedRows.push(
            `${row.doctor_name}: ${
              nextError instanceof Error
                ? nextError.message
                : "Failed to create payment order."
            }`,
          );
        }
      }

      if (createdPayouts.length > 0) {
        setSelectedPayout(createdPayouts[createdPayouts.length - 1] ?? null);
        setActiveView("payouts");
        setSelectedDoctorIds(new Set());
        await refreshPayouts();
        await refreshMonthlyEarnings();
        setActionNotice(
          `${actionLabel} created ${createdPayouts.length} payout order${
            createdPayouts.length === 1 ? "" : "s"
          }.`,
        );
      }

      if (failedRows.length > 0) {
        setActionError(`Some payout orders failed. ${failedRows.join(" ")}`);
      }
    } finally {
      setCreateLoading(false);
    }
  }

  async function openReviewDrawer(row: AdminDoctorMonthlyEarningsRow) {
    setMonthlyActionMenuDoctorId(null);
    setActionMenuPayoutId(null);
    setReviewDoctor(row);
    setPayoutReviewOpen(false);
    setDoctorUserId(row.doctor_user_id);
    setFromDate(toDatetimeLocalValueFromIso(monthlyEarnings.range.from));
    setToDate(toDatetimeLocalValueFromIso(monthlyEarnings.range.to));
    await previewEligiblePayments(row.doctor_user_id);

    if (row.last_payout) {
      await loadPayoutDetail(row.last_payout.id);
    } else {
      setSelectedPayout(null);
    }
  }

  async function openPayoutBatchReview(payout: AdminDoctorPayoutBatch) {
    setMonthlyActionMenuDoctorId(null);
    setActionMenuPayoutId(null);
    setReviewDoctor(null);
    setEligiblePreview(null);
    setPayoutReviewOpen(true);
    await loadPayoutDetail(payout.id);
  }

  function closePayoutReviewDrawer() {
    setReviewDoctor(null);
    setPayoutReviewOpen(false);
  }

  async function updateSelectedPayout(action: "mark_paid" | "cancel") {
    if (!selectedPayout) {
      return;
    }

    const trimmedTransferReference = transferReference.trim();
    const paidAtIso = toOptionalIsoDate(paidAt);

    if (action === "mark_paid" && !trimmedTransferReference) {
      setActionError(
        "Transfer reference / UTR is required before marking this payout paid.",
      );
      return;
    }

    if (action === "mark_paid" && !paidAtIso) {
      setActionError("Paid at is required before marking this payout paid.");
      return;
    }

    setDetailLoading(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const data = await adminFetchJson<PayoutUpdateResponse>(
        `/api/admin/doctor-payouts/${selectedPayout.id}`,
        {
          method: "PATCH",
          nextPath,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            action === "mark_paid"
              ? {
                  action,
                  transfer_reference: trimmedTransferReference,
                  paid_at: paidAtIso,
                  admin_notes: adminNotes.trim() || null,
                }
              : {
                  action,
                  reason:
                    cancelReason ||
                    (selectedPayout.status === "paid"
                      ? "Paid payout voided for admin retry."
                      : "Held for admin review."),
                  admin_notes: adminNotes.trim() || null,
                },
          ),
        },
      );

      if ("error" in data) {
        throw new Error(data.error || "Failed to update payout batch.");
      }

      setSelectedPayout(data.payout);
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        action === "mark_paid"
          ? "Payout marked paid."
          : selectedPayout.status === "paid"
            ? "Paid payout voided. Its captured payments are eligible again."
            : "Payout cancelled and released for retry.",
      );
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to update payout batch.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function voidPayoutBatch(payout: AdminDoctorPayoutBatch) {
    setActionMenuPayoutId(null);
    const shouldVoid = window.confirm(
      payout.status === "paid"
        ? "Void this paid payout? This keeps the audit record, marks the payout cancelled, and releases its payments so you can generate it again."
        : "Cancel this pending payout? This releases its payments so you can generate it again.",
    );

    if (!shouldVoid) {
      return;
    }

    setDetailLoading(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const data = await adminFetchJson<PayoutUpdateResponse>(
        `/api/admin/doctor-payouts/${payout.id}`,
        {
          method: "PATCH",
          nextPath,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            reason:
              payout.status === "paid"
                ? "Paid payout voided for admin retry."
                : "Pending payout cancelled for admin retry.",
            admin_notes: `Reset payout from Payments workspace for ${monthlyEarnings.range.label}`,
          }),
        },
      );

      if ("error" in data) {
        throw new Error(data.error || "Failed to void payout batch.");
      }

      setSelectedPayout(data.payout);
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        payout.status === "paid"
          ? "Paid payout voided. You can now generate it fresh."
          : "Pending payout cancelled. You can now generate it fresh.",
      );
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to void payout batch.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function toggleRowSelection(doctorUserId: string) {
    setSelectedDoctorIds((current) => {
      const next = new Set(current);
      if (next.has(doctorUserId)) {
        next.delete(doctorUserId);
      } else {
        next.add(doctorUserId);
      }
      return next;
    });
  }

  function toggleAllVisibleRows() {
    setSelectedDoctorIds((current) => {
      const next = new Set(current);
      const allSelected = visibleRows.every((row) =>
        next.has(row.doctor_user_id),
      );

      for (const row of visibleRows) {
        if (allSelected) {
          next.delete(row.doctor_user_id);
        } else {
          next.add(row.doctor_user_id);
        }
      }

      return next;
    });
  }

  function updateSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(nextKey);
    setSortDirection("desc");
  }

  function shiftSelectedMonth(delta: number) {
    const monthDate = monthInputValueToDate(selectedMonth);
    monthDate.setMonth(monthDate.getMonth() + delta);
    setSelectedMonth(toMonthInputValue(monthDate));
  }

  function selectMonth(monthIndex: number) {
    setSelectedMonth(toMonthInputValue(new Date(pickerYear, monthIndex, 1)));
    setMonthPickerOpen(false);
  }

  function renderSortLabel(label: string, key: SortKey) {
    const Icon =
      sortKey === key && sortDirection === "asc" ? ArrowUp : ArrowDown;

    return (
      <button
        type="button"
        className={styles.paymentTableSortButton}
        onClick={() => updateSort(key)}
      >
        {label}
        <Icon size={13} />
      </button>
    );
  }

  const financeCards = [
    {
      label: "Total Revenue",
      value: formatMoneySubunits(
        monthlyEarnings.summary.gross_collected_subunits,
      ),
      trend: getTrendValue(monthlyEarnings.summary.gross_collected_subunits, 0),
      subtext: `Gross collection / ${monthlyEarnings.summary.payment_count} captured payments`,
      icon: CircleDollarSign,
    },
    {
      label: "Doctor Payout Due",
      value: formatMoneySubunits(
        monthlyEarnings.summary.net_receivable_subunits,
      ),
      trend: getTrendValue(monthlyEarnings.summary.net_receivable_subunits, 0),
      subtext: "Net receivables pending settlement",
      icon: Banknote,
    },
    {
      label: "Platform Earnings",
      value: formatMoneySubunits(
        monthlyEarnings.summary.service_charge_subunits,
      ),
      trend: getTrendValue(monthlyEarnings.summary.service_charge_subunits, 0),
      subtext: "SheHealy charges",
      icon: Landmark,
    },
    {
      label: "Pending Settlements",
      value: String(processingPayouts.length),
      trend: `${processingPayouts.length} active`,
      subtext: "Awaiting transfer completion",
      icon: WalletCards,
    },
    {
      label: "Failed Payouts",
      value: String(failedPayouts.length),
      trend: failedPayouts.length > 0 ? "Needs review" : "0%",
      subtext: "Cancelled or failed settlement records",
      icon: AlertTriangle,
    },
    {
      label: "Completed Settlements",
      value: String(completedPayouts.length),
      trend: `${completedPayouts.length} paid`,
      subtext: formatMoneySubunits(
        completedPayouts.reduce(
          (total, payout) => total + payout.doctor_payout_subunits,
          0,
        ),
      ),
      icon: CheckCircle2,
    },
  ];
  const isRefreshing = loading || monthlyLoading;
  const headerActionsTarget =
    typeof document === "undefined"
      ? null
      : document.getElementById("admin-workspace-header-actions");

  return (
    <div className={styles.paymentsShell}>
      {headerActionsTarget
        ? createPortal(
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.headerRefreshButton} ${
                isRefreshing ? styles.headerRefreshButtonBusy : ""
              }`.trim()}
              onClick={() => {
                void refreshMonthlyEarnings();
                void refreshPayouts();
              }}
              disabled={isRefreshing}
            >
              <RefreshCw
                size={16}
                className={`${styles.headerRefreshIcon} ${
                  isRefreshing ? styles.headerRefreshIconSpinning : ""
                }`.trim()}
              />
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>,
            headerActionsTarget,
          )
        : null}
      <section className={styles.paymentsHero}>
        <div>
          <p className={styles.sectionEyebrow}>Payments</p>
          <h2 className={styles.sectionTitle}>Financial operations</h2>
          <p className={styles.sectionBody}>
            Manage Doctor Payouts and review monthly earnings summaries.
          </p>
        </div>
        <div className={styles.paymentsHeroActions}>
          <div
            className={styles.paymentMonthPicker}
            aria-label="Payment month selector"
          >
            <button
              type="button"
              className={styles.paymentMonthStep}
              onClick={() => shiftSelectedMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={styles.paymentMonthControl}
              onClick={() => setMonthPickerOpen((isOpen) => !isOpen)}
              aria-expanded={monthPickerOpen}
              aria-haspopup="dialog"
            >
              <CalendarDays size={17} />
              <span>
                <small>Payment month</small>
                <strong>{formatMonthInputLabel(selectedMonth)}</strong>
              </span>
            </button>
            <button
              type="button"
              className={styles.paymentMonthStep}
              onClick={() => shiftSelectedMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
            {selectedMonth !== currentMonth ? (
              <button
                type="button"
                className={styles.paymentMonthTodayButton}
                onClick={() => setSelectedMonth(currentMonth)}
              >
                This month
              </button>
            ) : null}
            {monthPickerOpen ? (
              <div
                className={styles.paymentMonthPopover}
                role="dialog"
                aria-label="Choose payment month"
              >
                <div className={styles.paymentMonthPopoverHeader}>
                  <button
                    type="button"
                    className={styles.paymentMonthStep}
                    onClick={() => setPickerYear((year) => year - 1)}
                    aria-label="Previous year"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <strong>{pickerYear}</strong>
                  <button
                    type="button"
                    className={styles.paymentMonthStep}
                    onClick={() => setPickerYear((year) => year + 1)}
                    aria-label="Next year"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
                <div className={styles.paymentMonthGrid}>
                  {MONTH_LABELS.map((month, index) => {
                    const value = toMonthInputValue(
                      new Date(pickerYear, index, 1),
                    );
                    return (
                      <button
                        key={month}
                        type="button"
                        className={`${styles.paymentMonthGridButton} ${
                          value === selectedMonth
                            ? styles.paymentMonthGridButtonActive
                            : ""
                        }`.trim()}
                        onClick={() => selectMonth(index)}
                      >
                        {month}
                      </button>
                    );
                  })}
                </div>
                <label className={styles.paymentMonthNativeJump}>
                  <span>Jump to</span>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(event) => {
                      setSelectedMonth(event.target.value);
                      setMonthPickerOpen(false);
                    }}
                    aria-label="Jump to payment month"
                  />
                </label>
                <div className={styles.paymentMonthPopoverActions}>
                  <button
                    type="button"
                    className={styles.paymentMonthTodayButton}
                    onClick={() => {
                      setSelectedMonth(currentMonth);
                      setMonthPickerOpen(false);
                    }}
                  >
                    This month
                  </button>
                  <button
                    type="button"
                    className={styles.paymentMonthTodayButton}
                    onClick={() => setMonthPickerOpen(false)}
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <nav className={styles.paymentsNav} aria-label="Payments navigation">
        <button
          type="button"
          className={`${styles.paymentsNavButton} ${
            activeView === "overview" ? styles.paymentsNavButtonActive : ""
          }`.trim()}
          onClick={() => setActiveView("overview")}
        >
          Overview
        </button>

        <div className={styles.paymentsNavGroup}>
          <button
            type="button"
            className={`${styles.paymentsNavButton} ${
              activeView === "earnings" || activeView === "payouts"
                ? styles.paymentsNavButtonActive
                : ""
            }`.trim()}
            onClick={() => setActiveView("earnings")}
          >
            Earnings
          </button>

          {activeView === "earnings" || activeView === "payouts" ? (
            <div className={styles.paymentsSubnav} aria-label="Earnings submenu">
              <button
                type="button"
                className={`${styles.paymentsSubnavButton} ${
                  activeView === "payouts" ? styles.paymentsSubnavButtonActive : ""
                }`.trim()}
                onClick={() => setActiveView("payouts")}
              >
                Payouts
              </button>
            </div>
          ) : null}
        </div>
      </nav>

      {actionError ? (
        <div className={styles.errorBanner}>
          <p className={styles.noticeTitle}>Payments error</p>
          <p className={styles.helperText}>{actionError}</p>
        </div>
      ) : null}

      {actionNotice ? (
        <div className={styles.successBanner}>
          <p className={styles.noticeTitle}>Payments updated</p>
          <p className={styles.helperText}>{actionNotice}</p>
        </div>
      ) : null}

      {monthlyError ? (
        <div className={styles.errorBanner}>
          <p className={styles.noticeTitle}>Earnings error</p>
          <p className={styles.helperText}>{monthlyError}</p>
        </div>
      ) : null}

      <section className={styles.paymentStatGrid}>
        {financeCards.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.label} className={styles.paymentStatCard}>
              <div className={styles.paymentStatIcon}>
                <Icon size={18} />
              </div>
              <div>
                <p className={styles.summaryLabel}>{card.label}</p>
                <p className={styles.paymentStatValue}>{card.value}</p>
                <p className={styles.summaryMeta}>{card.subtext}</p>
              </div>
              <span className={styles.paymentTrendBadge}>{card.trend}</span>
            </article>
          );
        })}
      </section>

      {activeView === "overview" ? (
        <section className={styles.paymentChartsGrid}>
          <article className={styles.paymentChartCard}>
            <div className={styles.paymentCardHeader}>
              <div>
                <p className={styles.tableTotalLabel}>Revenue vs Payouts</p>
                <p className={styles.helperText}>
                  {monthlyEarnings.range.label}
                </p>
              </div>
            </div>
            <div className={styles.paymentChartFrame}>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData.revenueVsPayouts}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                  />
                  <XAxis dataKey="label" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                    cursor={CHART_HOVER_CURSOR_STYLE}
                    formatter={(value) =>
                      formatMoneySubunits(Number(value) * 100)
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#60a5fa"
                    strokeWidth={3}
                    dot={{ fill: "#120b1f", stroke: "#60a5fa", strokeWidth: 2 }}
                    activeDot={{ ...CHART_ACTIVE_DOT_STYLE, stroke: "#93c5fd" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="payouts"
                    stroke="#4ade80"
                    strokeWidth={3}
                    dot={{ fill: "#120b1f", stroke: "#4ade80", strokeWidth: 2 }}
                    activeDot={{ ...CHART_ACTIVE_DOT_STYLE, stroke: "#86efac" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className={styles.paymentChartCard}>
            <div className={styles.paymentCardHeader}>
              <div>
                <p className={styles.tableTotalLabel}>Monthly Revenue</p>
                <p className={styles.helperText}>
                  Captured consultation revenue
                </p>
              </div>
            </div>
            <div className={styles.paymentChartFrame}>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={chartData.monthlyRevenue}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                  />
                  <XAxis dataKey="label" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                    cursor={CHART_HOVER_CURSOR_STYLE}
                    formatter={(value) =>
                      formatMoneySubunits(Number(value) * 100)
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#60a5fa"
                    radius={[8, 8, 0, 0]}
                    activeBar={{ fill: "#93c5fd" }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className={styles.paymentChartCard}>
            <div className={styles.paymentCardHeader}>
              <div>
                <p className={styles.tableTotalLabel}>Payment Method Split</p>
                <p className={styles.helperText}>Current payout allocation</p>
              </div>
            </div>
            <div className={styles.paymentChartFrame}>
              {chartData.paymentSplit.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={chartData.paymentSplit}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={86}
                      paddingAngle={3}
                      stroke="rgba(18, 11, 31, 0.98)"
                      strokeWidth={2}
                    >
                      {chartData.paymentSplit.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                      wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                      cursor={false}
                      formatter={(value) => formatMoneySubunits(Number(value))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <PaymentsEmptyState
                  title="No split data"
                  body="No payment allocation exists for the selected month."
                  actionLabel="Refresh"
                  onAction={() => void refreshMonthlyEarnings()}
                />
              )}
            </div>
          </article>

          <article className={styles.paymentChartCard}>
            <div className={styles.paymentCardHeader}>
              <div>
                <p className={styles.tableTotalLabel}>Top Earning Doctors</p>
                <p className={styles.helperText}>Gross collection by doctor</p>
              </div>
            </div>
            <div className={styles.paymentChartFrame}>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={chartData.topDoctors}
                  layout="vertical"
                  margin={{ left: 40 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                  />
                  <XAxis type="number" stroke="#94a3b8" />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={100}
                    stroke="#94a3b8"
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    labelStyle={CHART_TOOLTIP_LABEL_STYLE}
                    itemStyle={CHART_TOOLTIP_ITEM_STYLE}
                    wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
                    cursor={CHART_HOVER_CURSOR_STYLE}
                    formatter={(value) =>
                      formatMoneySubunits(Number(value) * 100)
                    }
                  />
                  <Bar
                    dataKey="value"
                    fill="#14b8a6"
                    radius={[0, 8, 8, 0]}
                    activeBar={{ fill: "#2dd4bf" }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </section>
      ) : null}

      {activeView === "earnings" || activeView === "payouts" ? (
        <section className={styles.paymentTablePanel}>
          <div className={styles.paymentTableToolbar}>
            <div>
              <p className={styles.tableTotalLabel}>
                {activeView === "earnings" ? "Doctor payouts" : "Payout review"}
              </p>
              <p className={styles.helperText}>
                {filteredRows.length} doctors / {monthlyEarnings.range.label}
              </p>
            </div>
            <div className={styles.paymentToolbarControls}>
              <label className={styles.paymentSearchControl}>
                <Search size={15} />
                <input
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setTablePage(1);
                  }}
                  placeholder="Search doctor or ID"
                />
              </label>
              <label className={styles.paymentFilterControl}>
                <SlidersHorizontal size={15} />
                <select
                  value={doctorStatusFilter}
                  onChange={(event) => {
                    setDoctorStatusFilter(event.target.value);
                    setTablePage(1);
                  }}
                >
                  <option value="all">All statuses</option>
                  <option value="ready_for_payout">Pending</option>
                  <option value="partially_batched">Processing</option>
                  <option value="payout_created">On Hold</option>
                  <option value="paid">Paid</option>
                </select>
              </label>
              <label className={styles.paymentFilterControl}>
                <select
                  value={specialtyFilter}
                  onChange={(event) => {
                    setSpecialtyFilter(event.target.value);
                    setTablePage(1);
                  }}
                >
                  {specialtyOptions.map((option) => (
                    <option key={option} value={option}>
                      {option === "all" ? "All specialties" : option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {monthlyLoading ? (
            <PaymentsSkeleton />
          ) : filteredRows.length === 0 ? (
            <PaymentsEmptyState
              title="No payouts found"
              body="Try changing the month, status, specialty, or search filters."
              actionLabel="Clear filters"
              onAction={() => {
                setSearchTerm("");
                setDoctorStatusFilter("all");
                setSpecialtyFilter("all");
              }}
            />
          ) : (
            <div className={styles.paymentTableWrap}>
              <table className={styles.paymentPremiumTable}>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={
                          visibleRows.length > 0 &&
                          visibleRows.every((row) =>
                            selectedDoctorIds.has(row.doctor_user_id),
                          )
                        }
                        onChange={toggleAllVisibleRows}
                        aria-label="Select all visible payout rows"
                      />
                    </th>
                    <th>{renderSortLabel("Doctor", "doctor")}</th>
                    <th>Specialization</th>
                    <th>
                      {renderSortLabel(
                        "Monthly consultations",
                        "consultations",
                      )}
                    </th>
                    <th>{renderSortLabel("Gross earning", "gross")}</th>
                    <th>{renderSortLabel("Platform Fee", "platformFee")}</th>
                    <th>Adjustments</th>
                    <th>{renderSortLabel("Net payable", "net")}</th>
                    <th>{renderSortLabel("Status", "status")}</th>
                    <th>Last payout</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => (
                    <tr key={row.doctor_user_id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedDoctorIds.has(row.doctor_user_id)}
                          onChange={() =>
                            toggleRowSelection(row.doctor_user_id)
                          }
                          aria-label={`Select ${row.doctor_name}`}
                        />
                      </td>
                      <td>
                        <div className={styles.paymentDoctorCell}>
                          <span className={styles.paymentAvatar}>
                            {getDoctorInitials(row.doctor_name)}
                          </span>
                          <span>
                            <strong>{row.doctor_name}</strong>
                            <small>{row.doctor_user_id}</small>
                          </span>
                        </div>
                      </td>
                      <td>{getRowSpecialization(row)}</td>
                      <td>{row.consultation_count}</td>
                      <td>
                        {formatMoneySubunits(
                          row.gross_collected_subunits,
                          row.currency,
                        )}
                      </td>
                      <td>
                        {formatMoneySubunits(
                          row.service_charge_subunits,
                          row.currency,
                        )}
                      </td>
                      <td>{formatMoneySubunits(0, row.currency)}</td>
                      <td>
                        {formatMoneySubunits(
                          row.net_payable_subunits,
                          row.currency,
                        )}
                      </td>
                      <td>
                        <PaymentStatusBadge
                          label={formatMonthlyStatus(row.status)}
                          className={getMonthlyStatusClass(row.status)}
                        />
                      </td>
                      <td>
                        {row.last_payout ? (
                          <span className={styles.paymentStackedCell}>
                            <strong>
                              {formatStatus(row.last_payout.status)}
                            </strong>
                            <small>
                              {formatAdminDateTime(
                                row.last_payout.paid_at ??
                                  row.last_payout.created_at,
                              )}
                            </small>
                          </span>
                        ) : (
                          <span className={styles.helperText}>
                            No payout yet
                          </span>
                        )}
                      </td>
                      <td>
                        <div
                          className={styles.menuWrap}
                          ref={
                            monthlyActionMenuDoctorId === row.doctor_user_id
                              ? actionMenuRef
                              : null
                          }
                        >
                          <button
                            type="button"
                            className={styles.iconButton}
                            aria-haspopup="menu"
                            aria-expanded={
                              monthlyActionMenuDoctorId === row.doctor_user_id
                            }
                            aria-label={`Open payout actions for ${row.doctor_name}`}
                            onClick={() => {
                              setActionMenuPayoutId(null);
                              setMonthlyActionMenuDoctorId((current) =>
                                current === row.doctor_user_id
                                  ? null
                                  : row.doctor_user_id,
                              );
                            }}
                          >
                            <MoreHorizontal size={18} />
                          </button>

                          {monthlyActionMenuDoctorId === row.doctor_user_id
                            ? createPortal(
                                <div
                                  ref={actionMenuPopupRef}
                                  className={`${styles.popupMenu} ${styles.popupMenuFloating}`.trim()}
                                  role="menu"
                                  aria-label={`Payout actions for ${row.doctor_name}`}
                                  style={{
                                    top: actionMenuPosition?.top ?? 0,
                                    left: actionMenuPosition?.left ?? 0,
                                    visibility: actionMenuPosition
                                      ? "visible"
                                      : "hidden",
                                  }}
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.popupMenuItem}
                                    onClick={() => void openReviewDrawer(row)}
                                  >
                                    Review
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.popupMenuItem}
                                    onClick={() =>
                                      void createPaymentOrderForDoctor(row)
                                    }
                                    disabled={
                                      createLoading ||
                                      row.net_receivable_subunits <= 0
                                    }
                                  >
                                    Create payment order
                                  </button>
                                </div>,
                                document.body,
                              )
                            : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className={styles.paymentPagination}>
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={tablePage <= 1}
              onClick={() =>
                setTablePage((current) => Math.max(1, current - 1))
              }
            >
              Previous
            </button>
            <span>
              Page {tablePage} of {pageCount}
            </span>
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={tablePage >= pageCount}
              onClick={() =>
                setTablePage((current) => Math.min(pageCount, current + 1))
              }
            >
              Next
            </button>
          </div>
        </section>
      ) : null}

      <section className={styles.paymentTablePanel}>
        <div className={styles.paymentCardHeader}>
          <div>
            <p className={styles.tableTotalLabel}>Settlement batches</p>
            <p className={styles.helperText}>
              Existing payout batch processing state
            </p>
          </div>
          <div className={styles.couponFilterGroup} aria-label="Filter payouts">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`${styles.couponFilterButton} ${
                  status === filter ? styles.couponFilterButtonActive : ""
                }`.trim()}
                onClick={() => {
                  setStatus(filter);
                  setPage(1);
                }}
              >
                {formatStatus(filter)}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className={styles.errorBanner}>
            <p className={styles.noticeTitle}>Payouts error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}

        <div className={styles.paymentTableWrap}>
          <table className={styles.paymentPremiumTable}>
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Status</th>
                <th>Payout</th>
                <th>Gross</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <AdminInlineLoader label="Loading payout batches..." />
                  </td>
                </tr>
              ) : payouts.items.length > 0 ? (
                payouts.items.map((payout) => (
                  <tr key={payout.id}>
                    <td>
                      <div className={styles.paymentDoctorCell}>
                        <span className={styles.paymentAvatar}>
                          {getDoctorInitials(payout.doctor_name)}
                        </span>
                        <span>
                          <strong>{payout.doctor_name}</strong>
                          <small>
                            {payout.payment_count} payment
                            {payout.payment_count === 1 ? "" : "s"}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <PaymentStatusBadge
                        label={
                          payout.status === "cancelled"
                            ? "Failed"
                            : formatStatus(payout.status)
                        }
                        className={getBatchStatusClass(payout.status)}
                      />
                    </td>
                    <td>
                      {formatMoneySubunits(payout.doctor_payout_subunits)}
                    </td>
                    <td>
                      {formatMoneySubunits(payout.gross_collected_subunits)}
                    </td>
                    <td>{formatAdminDateTime(payout.created_at)}</td>
                    <td>
                      <div
                        className={styles.menuWrap}
                        ref={
                          actionMenuPayoutId === payout.id
                            ? actionMenuRef
                            : null
                        }
                      >
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-haspopup="menu"
                          aria-expanded={actionMenuPayoutId === payout.id}
                          aria-label={`Open actions for payout ${payout.id}`}
                          onClick={() => {
                            setMonthlyActionMenuDoctorId(null);
                            setActionMenuPayoutId((current) =>
                              current === payout.id ? null : payout.id,
                            );
                          }}
                        >
                          <MoreHorizontal size={18} />
                        </button>

                        {actionMenuPayoutId === payout.id
                          ? createPortal(
                              <div
                                ref={actionMenuPopupRef}
                                className={`${styles.popupMenu} ${styles.popupMenuFloating}`.trim()}
                                role="menu"
                                aria-label={`Payout actions for ${payout.doctor_name}`}
                                style={{
                                  top: actionMenuPosition?.top ?? 0,
                                  left: actionMenuPosition?.left ?? 0,
                                  visibility: actionMenuPosition
                                    ? "visible"
                                    : "hidden",
                                }}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  className={styles.popupMenuItem}
                                  onClick={() =>
                                    void openPayoutBatchReview(payout)
                                  }
                                >
                                  Review
                                </button>
                                {payout.status === "paid" ||
                                payout.status === "pending_transfer" ? (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                    onClick={() => void voidPayoutBatch(payout)}
                                    disabled={detailLoading}
                                  >
                                    {payout.status === "paid"
                                      ? "Void paid payout"
                                      : "Cancel payout"}
                                  </button>
                                ) : null}
                              </div>,
                              document.body,
                            )
                          : null}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <PaymentsEmptyState
                      title="No settlements this month"
                      body="Generated settlement batches will appear here."
                      actionLabel="Refresh"
                      onAction={() => void refreshPayouts()}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedDoctorIds.size > 0 ? (
        <div className={styles.paymentBulkBar}>
          <p>
            {selectedDoctorIds.size} doctors selected / Total payout{" "}
            {formatMoneySubunits(selectedTotal)}
          </p>
          <div>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={exportSelectedRowsCsv}
            >
              Export CSV
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() =>
                void createPaymentOrdersForSelectedRows("Settlement generation")
              }
              disabled={createLoading || selectedTotal <= 0}
            >
              Generate Settlement
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() =>
                void createPaymentOrdersForSelectedRows("Batch approval")
              }
              disabled={createLoading || selectedTotal <= 0}
            >
              Approve Batch
            </button>
          </div>
        </div>
      ) : null}

      {reviewDoctor || payoutReviewOpen ? (
        <div
          className={styles.paymentDrawerOverlay}
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePayoutReviewDrawer();
            }
          }}
        >
          <aside className={styles.paymentReviewDrawer}>
            <div className={styles.paymentDrawerHeader}>
              <div className={styles.paymentDoctorCell}>
                <span className={styles.paymentAvatarLarge}>
                  {getDoctorInitials(
                    reviewDoctor?.doctor_name ??
                      selectedPayout?.doctor_user_id ??
                      "Payout",
                  )}
                </span>
                <span>
                  <strong>
                    {reviewDoctor?.doctor_name ??
                      selectedPayout?.doctor_user_id ??
                      "Payout review"}
                  </strong>
                  <small>
                    {reviewDoctor
                      ? getRowSpecialization(reviewDoctor)
                      : selectedPayout
                        ? `${formatStatus(selectedPayout.status)} / ${selectedPayout.payment_count} payment${selectedPayout.payment_count === 1 ? "" : "s"}`
                        : "Settlement batch"}
                  </small>
                </span>
              </div>
              <button
                type="button"
                className={styles.iconButton}
                onClick={closePayoutReviewDrawer}
                aria-label="Close payout review"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.paymentDrawerBody}>
              {detailLoading || createLoading ? (
                <PaymentsSkeleton />
              ) : (
                <>
                  <section className={styles.paymentDrawerSection}>
                    <p className={styles.tableTotalLabel}>Doctor Details</p>
                    <div className={styles.paymentDetailGrid}>
                      <span>Bank details</span>
                      <strong>
                        {bankSummary(
                          reviewDoctor
                            ? (eligiblePreview?.bank_account ?? null)
                            : (selectedPayout?.bank_account ?? null),
                        )}
                      </strong>
                      <span>UPI ID</span>
                      <strong>Not on file</strong>
                      <span>KYC status</span>
                      <strong>
                        {(
                          reviewDoctor
                            ? eligiblePreview?.bank_account.saved
                            : selectedPayout?.bank_account.saved
                        )
                          ? "Verified"
                          : "Pending"}
                      </strong>
                    </div>
                  </section>

                  <section className={styles.paymentDrawerSection}>
                    <p className={styles.tableTotalLabel}>Earnings Breakdown</p>
                    <div className={styles.paymentMiniTableWrap}>
                      <table className={styles.paymentPremiumTable}>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Patient</th>
                            <th>Consultation Type</th>
                            <th>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(reviewDoctor
                            ? (eligiblePreview?.payments ?? [])
                            : (selectedPayout?.payments ?? [])
                          ).map((payment) => (
                            <tr key={payment.payment_id}>
                              <td>
                                {formatAdminDateTime(payment.captured_at)}
                              </td>
                              <td>{payment.patient_name}</td>
                              <td>Consultation</td>
                              <td>
                                {formatMoneySubunits(
                                  payment.amount_subunits,
                                  payment.currency,
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className={styles.paymentBreakdownList}>
                      <span>Gross Earnings</span>
                      <strong>
                        {formatMoneySubunits(
                          reviewDoctor?.gross_collected_subunits ??
                            selectedPayout?.gross_collected_subunits ??
                            0,
                        )}
                      </strong>
                      <span>Refunds</span>
                      <strong>{formatMoneySubunits(0)}</strong>
                      <span>Platform Fee</span>
                      <strong>
                        {formatMoneySubunits(
                          reviewDoctor?.service_charge_subunits ??
                            selectedPayout?.service_charge_subunits ??
                            0,
                        )}
                      </strong>
                      <span>Taxes</span>
                      <strong>{formatMoneySubunits(0)}</strong>
                      <span>Adjustments</span>
                      <strong>{formatMoneySubunits(0)}</strong>
                      <span>Final Net Payout</span>
                      <strong>
                        {formatMoneySubunits(
                          reviewDoctor?.net_payable_subunits ??
                            selectedPayout?.doctor_payout_subunits ??
                            0,
                        )}
                      </strong>
                    </div>
                  </section>

                  {selectedPayout?.status === "pending_transfer" ? (
                    <section className={styles.paymentDrawerSection}>
                      <p className={styles.tableTotalLabel}>
                        Confirm bank transfer
                      </p>
                      <p className={styles.helperText}>
                        After the transfer is sent, save the reference here and
                        mark this payout as paid.
                      </p>
                      <label className={styles.paymentCompletionField}>
                        <span>Transfer reference / UTR</span>
                        <input
                          className={styles.searchInput}
                          value={transferReference}
                          onChange={(event) =>
                            setTransferReference(event.target.value)
                          }
                          placeholder="Enter UTR or bank reference"
                        />
                      </label>
                      <label className={styles.paymentCompletionField}>
                        <span>Paid at</span>
                        <input
                          className={styles.searchInput}
                          type="datetime-local"
                          value={paidAt}
                          onChange={(event) => setPaidAt(event.target.value)}
                        />
                      </label>
                      <label className={styles.paymentCompletionField}>
                        <span>Admin notes</span>
                        <textarea
                          className={styles.textArea}
                          value={adminNotes}
                          onChange={(event) =>
                            setAdminNotes(event.target.value)
                          }
                          placeholder="Optional note for the admin team"
                        />
                      </label>
                    </section>
                  ) : null}

                  <section className={styles.paymentDrawerSection}>
                    <p className={styles.tableTotalLabel}>Payout activity</p>
                    <p className={styles.helperText}>
                      Use this as the history for this payout batch.
                    </p>
                    <div className={styles.paymentDetailGrid}>
                      <span>Status</span>
                      <strong>
                        {selectedPayout
                          ? formatStatus(selectedPayout.status)
                          : "Draft"}
                      </strong>
                      <span>Created</span>
                      <strong>
                        {selectedPayout
                          ? formatAdminDateTime(selectedPayout.created_at)
                          : monthlyEarnings.range.label}
                      </strong>
                      {selectedPayout?.paid_at ? (
                        <>
                          <span>Paid at</span>
                          <strong>
                            {formatAdminDateTime(selectedPayout.paid_at)}
                          </strong>
                        </>
                      ) : null}
                      {selectedPayout?.transfer_reference ? (
                        <>
                          <span>Transfer reference</span>
                          <strong>{selectedPayout.transfer_reference}</strong>
                        </>
                      ) : null}
                      {selectedPayout?.cancelled_at ? (
                        <>
                          <span>Cancelled at</span>
                          <strong>
                            {formatAdminDateTime(selectedPayout.cancelled_at)}
                          </strong>
                          <span>Failure reason</span>
                          <strong>
                            {selectedPayout.cancellation_reason ??
                              "Settlement cancelled by admin."}
                          </strong>
                        </>
                      ) : null}
                    </div>
                  </section>

                  <section className={styles.paymentDrawerSection}>
                    <p className={styles.tableTotalLabel}>Current step</p>
                    <p className={styles.helperText}>
                      The glowing step shows where this payout is currently
                      sitting.
                    </p>
                    <ol className={styles.paymentTimeline}>
                      {[
                        {
                          label: "Batch created",
                          status:
                            selectedPayout || reviewDoctor ? "done" : "pending",
                        },
                        {
                          label: "Waiting for transfer",
                          status:
                            selectedPayout?.status === "paid"
                              ? "done"
                              : selectedPayout?.status === "pending_transfer"
                                ? "active"
                                : selectedPayout?.status === "cancelled"
                                  ? "done"
                                  : "pending",
                        },
                        {
                          label: "Cancelled",
                          status:
                            selectedPayout?.status === "cancelled"
                              ? "active"
                              : "pending",
                        },
                        {
                          label: "Paid",
                          status:
                            selectedPayout?.status === "paid"
                              ? "active"
                              : "pending",
                        },
                      ]
                        .filter((item) =>
                          item.label === "Payout cancelled"
                            ? selectedPayout?.status === "cancelled"
                            : true,
                        )
                        .map((item) => (
                          <li
                            key={item.label}
                            className={
                              item.status === "active"
                                ? styles.paymentTimelineActive
                                : item.status === "done"
                                  ? styles.paymentTimelineDone
                                  : ""
                            }
                          >
                            <span />
                            <p>{item.label}</p>
                          </li>
                        ))}
                    </ol>
                  </section>
                </>
              )}
            </div>

            <div className={styles.paymentDrawerActions}>
              {reviewDoctor ? (
                <button
                  type="button"
                  className={styles.primaryButton}
                  onClick={() => void createPaymentOrderForDoctor(reviewDoctor)}
                  disabled={
                    createLoading || reviewDoctor.net_receivable_subunits <= 0
                  }
                >
                  <ShieldCheck size={15} />
                  Approve
                </button>
              ) : null}
              {selectedPayout ? (
                <button
                  type="button"
                  className={styles.dangerButton}
                  onClick={() => {
                    if (
                      selectedPayout.status === "pending_transfer" ||
                      selectedPayout.status === "paid"
                    ) {
                      void updateSelectedPayout("cancel");
                      return;
                    }
                    setActionError(
                      "Hold needs an existing pending or paid payout batch to cancel.",
                    );
                  }}
                >
                  {selectedPayout.status === "paid"
                    ? "Void paid payout"
                    : "Hold / Cancel payout"}
                </button>
              ) : null}
              {selectedPayout?.status === "pending_transfer" ? (
                <button
                  type="button"
                  className={`${styles.primaryButton} ${styles.successButton}`.trim()}
                  onClick={() => void updateSelectedPayout("mark_paid")}
                  disabled={!transferReference.trim()}
                >
                  <FileCheck2 size={15} />
                  Mark as paid
                </button>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
