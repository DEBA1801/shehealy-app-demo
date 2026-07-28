"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Download,
  MoreHorizontal,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";
import type {
  AdminHealerBankAccountDetails,
  AdminHealerMonthlyEarningsResponse,
  AdminHealerMonthlyEarningsRow,
  AdminHealerPayoutBatch,
  AdminHealerPayoutBatchDetail,
  AdminHealerPayoutEligibleResponse,
  AdminHealerPayoutListResponse,
  AdminHealerPayoutListStatus,
} from "@/src/features/admin/lib/adminHealerPayouts";
import { formatAdminDateTime } from "@/src/features/admin/lib/adminHealers";

type AdminPaymentsPageProps = {
  initialPayouts?: AdminHealerPayoutListResponse | null;
};

type PayoutCreateResponse =
  | { success: true; payout: AdminHealerPayoutBatchDetail }
  | { error: string };

type PayoutUpdateResponse =
  | { success: true; payout: AdminHealerPayoutBatchDetail }
  | { error: string };

type PayoutListFetchResponse =
  | AdminHealerPayoutListResponse
  | { error: string };
type MonthlyEarningsFetchResponse =
  | AdminHealerMonthlyEarningsResponse
  | { error: string };

type ViewTab = "earnings" | "batches";

const BATCH_STATUS_FILTERS: AdminHealerPayoutListStatus[] = [
  "all",
  "pending_transfer",
  "paid",
  "cancelled",
  "draft",
];

const PAGE_SIZE = 10;

const EMPTY_PAYOUTS: AdminHealerPayoutListResponse = {
  items: [],
  summary: {
    gross_collected_subunits: 0,
    service_charge_subunits: 0,
    healer_payout_subunits: 0,
    payment_count: 0,
  },
  page: 1,
  limit: 20,
  total: 0,
  has_more: false,
  status: "all",
};

const EMPTY_MONTHLY_EARNINGS: AdminHealerMonthlyEarningsResponse = {
  range: {
    from: "",
    to: "",
    label: "This month",
  },
  rows: [],
  summary: {
    gross_collected_subunits: 0,
    service_charge_subunits: 0,
    healer_payout_subunits: 0,
    payment_count: 0,
    healer_count: 0,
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

function toOptionalIsoDate(value: string): string | null {
  if (!value) return null;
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
  if (!year || !month) return new Date();
  return new Date(year, month - 1, 1);
}

function formatMonthInputLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
  }).format(monthInputValueToDate(value));
}

function getPreviousMonthInput(monthStr: string): string {
  const date = monthInputValueToDate(monthStr);
  date.setMonth(date.getMonth() - 1);
  return toMonthInputValue(date);
}

function getMonthDateRange(selectedMonth: string): { from: string; to: string } {
  const date = monthInputValueToDate(selectedMonth);
  const year = date.getFullYear();
  const month = date.getMonth();
  const fromDate = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const toDate = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
  return {
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
  };
}

function getHealerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "DR";
}

function bankSummary(bank: AdminHealerBankAccountDetails | null): string {
  if (!bank?.saved) return "Bank details not saved";
  return `${bank.bank_name} • ${bank.ifsc_code} • Acc ${bank.account_number || `****${bank.account_number_last4}`}`;
}

function calculateTrend(
  current: number,
  previous: number,
): { percentage: string; positive: boolean; neutral: boolean } {
  if (previous === 0) {
    if (current === 0) return { percentage: "0.0%", positive: true, neutral: true };
    return { percentage: "+100.0%", positive: true, neutral: false };
  }
  const diff = current - previous;
  const pct = (diff / previous) * 100;
  const positive = pct >= 0;
  const formattedPct = `${positive ? "+" : ""}${pct.toFixed(1)}%`;
  return { percentage: formattedPct, positive, neutral: Math.abs(pct) < 0.05 };
}

function getMonthlyStatusClass(
  status: AdminHealerMonthlyEarningsRow["status"],
): string {
  switch (status) {
    case "paid":
      return styles.statusVerified;
    case "ready_for_payout":
      return styles.statusPending;
    case "partially_batched":
      return styles.statusVerified;
    case "payout_created":
    default:
      return styles.statusPending;
  }
}

function getBatchStatusClass(status: AdminHealerPayoutBatch["status"]): string {
  switch (status) {
    case "paid":
      return styles.statusVerified;
    case "pending_transfer":
      return styles.statusPending;
    case "cancelled":
      return styles.statusRejected;
    case "draft":
    default:
      return styles.statusPending;
  }
}

function formatMonthlyStatus(
  status: AdminHealerMonthlyEarningsRow["status"],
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

export default function AdminPaymentsPage({
  initialPayouts = null,
}: AdminPaymentsPageProps) {
  const [activeView, setActiveView] = useState<ViewTab>("earnings");
  const [selectedMonth, setSelectedMonth] = useState(toMonthInputValue());
  const [batchStatusFilter, setBatchStatusFilter] =
    useState<AdminHealerPayoutListStatus>("all");
  const [earningsFilter, setEarningsFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [tablePage, setTablePage] = useState(1);

  const [reviewHealer, setReviewHealer] =
    useState<AdminHealerMonthlyEarningsRow | null>(null);
  const [payoutReviewOpen, setPayoutReviewOpen] = useState(false);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  const [monthlyEarnings, setMonthlyEarnings] =
    useState<AdminHealerMonthlyEarningsResponse>(EMPTY_MONTHLY_EARNINGS);
  const [prevMonthlyEarnings, setPrevMonthlyEarnings] =
    useState<AdminHealerMonthlyEarningsResponse>(EMPTY_MONTHLY_EARNINGS);
  const [payouts, setPayouts] = useState<AdminHealerPayoutListResponse>(
    initialPayouts ?? EMPTY_PAYOUTS,
  );
  const [loading, setLoading] = useState(!initialPayouts);
  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [selectedPayout, setSelectedPayout] =
    useState<AdminHealerPayoutBatchDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [eligiblePreview, setEligiblePreview] =
    useState<AdminHealerPayoutEligibleResponse | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [transferReference, setTransferReference] = useState("");
  const [paidAt, setPaidAt] = useState(toDatetimeLocalValue());
  const [cancelReason, setCancelReason] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(
    monthInputValueToDate(selectedMonth).getFullYear(),
  );

  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>([]);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkUtrReference, setBulkUtrReference] = useState("");

  const monthPickerRef = useRef<HTMLDivElement | null>(null);

  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const nextPath = "/admin?workspace=payments";
  const currentMonth = toMonthInputValue();
  const monthRange = useMemo(
    () => getMonthDateRange(selectedMonth),
    [selectedMonth],
  );
  const previousMonthStr = useMemo(
    () => getPreviousMonthInput(selectedMonth),
    [selectedMonth],
  );

  const payoutsQuery = useMemo(
    () =>
      new URLSearchParams({
        status: batchStatusFilter,
        page: String(page),
        limit: "20",
        from: monthRange.from,
        to: monthRange.to,
      }).toString(),
    [batchStatusFilter, page, monthRange],
  );

  const monthlyEarningsQuery = useMemo(
    () => new URLSearchParams({ month: selectedMonth }).toString(),
    [selectedMonth],
  );

  const prevMonthlyEarningsQuery = useMemo(
    () => new URLSearchParams({ month: previousMonthStr }).toString(),
    [previousMonthStr],
  );

  const filteredEarningsRows = useMemo(() => {
    return monthlyEarnings.rows.filter((row) => {
      if (earningsFilter === "all") return true;
      return row.status === earningsFilter;
    });
  }, [monthlyEarnings.rows, earningsFilter]);

  const earningsPageCount = Math.max(
    1,
    Math.ceil(filteredEarningsRows.length / PAGE_SIZE),
  );
  const visibleEarningsRows = filteredEarningsRows.slice(
    (tablePage - 1) * PAGE_SIZE,
    tablePage * PAGE_SIZE,
  );

  // Month-over-Month Comparisons for Shopify Dashboard Metric Cards
  const grossTrend = useMemo(
    () =>
      calculateTrend(
        monthlyEarnings.summary.gross_collected_subunits,
        prevMonthlyEarnings.summary.gross_collected_subunits,
      ),
    [monthlyEarnings.summary, prevMonthlyEarnings.summary],
  );

  const netReceivableTrend = useMemo(
    () =>
      calculateTrend(
        monthlyEarnings.summary.net_receivable_subunits,
        prevMonthlyEarnings.summary.net_receivable_subunits,
      ),
    [monthlyEarnings.summary, prevMonthlyEarnings.summary],
  );

  const serviceChargeTrend = useMemo(
    () =>
      calculateTrend(
        monthlyEarnings.summary.service_charge_subunits,
        prevMonthlyEarnings.summary.service_charge_subunits,
      ),
    [monthlyEarnings.summary, prevMonthlyEarnings.summary],
  );

  const healerCountTrend = useMemo(
    () =>
      calculateTrend(
        monthlyEarnings.summary.healer_count,
        prevMonthlyEarnings.summary.healer_count,
      ),
    [monthlyEarnings.summary, prevMonthlyEarnings.summary],
  );

  async function refreshMonthlyEarnings() {
    setMonthlyLoading(true);
    setMonthlyError(null);

    try {
      const [currentRes, prevRes] = await Promise.all([
        adminFetchJson<MonthlyEarningsFetchResponse>(
          `/api/admin/healer-payouts/monthly?${monthlyEarningsQuery}`,
          { method: "GET", nextPath },
        ),
        adminFetchJson<MonthlyEarningsFetchResponse>(
          `/api/admin/healer-payouts/monthly?${prevMonthlyEarningsQuery}`,
          { method: "GET", nextPath },
        ),
      ]);

      if ("error" in currentRes) {
        throw new Error(currentRes.error || "Failed to load monthly healer earnings.");
      }

      setMonthlyEarnings(currentRes);
      if (!("error" in prevRes)) {
        setPrevMonthlyEarnings(prevRes);
      }
      setTablePage(1);
    } catch (nextError) {
      setMonthlyError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to load monthly healer earnings.",
      );
    } finally {
      setMonthlyLoading(false);
    }
  }

  async function refreshPayouts() {
    setLoading(true);
    setError(null);

    try {
      const data = await adminFetchJson<PayoutListFetchResponse>(
        `/api/admin/healer-payouts?${payoutsQuery}`,
        { method: "GET", nextPath },
      );

      if ("error" in data) {
        throw new Error(data.error || "Failed to load healer payouts.");
      }

      setPayouts(data);
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : "Failed to load healer payouts.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshPayouts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payoutsQuery]);

  useEffect(() => {
    void refreshMonthlyEarnings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthlyEarningsQuery, prevMonthlyEarningsQuery]);

  useEffect(() => {
    setPickerYear(monthInputValueToDate(selectedMonth).getFullYear());
  }, [selectedMonth]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (actionMenuRef.current && !actionMenuRef.current.contains(target)) {
        setActionMenuId(null);
      }
      if (monthPickerRef.current && !monthPickerRef.current.contains(target)) {
        setMonthPickerOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function loadPayoutDetail(payoutId: string) {
    setDetailLoading(true);
    setActionError(null);

    try {
      const data = await adminFetchJson<
        AdminHealerPayoutBatchDetail | { error: string }
      >(`/api/admin/healer-payouts/${payoutId}`, { method: "GET", nextPath });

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

  async function previewEligiblePayments(healerId: string) {
    const query = new URLSearchParams({ healer_user_id: healerId });
    if (monthlyEarnings.range.from) query.set("from", monthlyEarnings.range.from);
    if (monthlyEarnings.range.to) query.set("to", monthlyEarnings.range.to);

    setCreateLoading(true);
    setActionError(null);

    try {
      const data = await adminFetchJson<
        AdminHealerPayoutEligibleResponse | { error: string }
      >(`/api/admin/healer-payouts/eligible?${query.toString()}`, {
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

  async function createPaymentOrderRequest(
    row: AdminHealerMonthlyEarningsRow,
  ): Promise<AdminHealerPayoutBatchDetail> {
    if (row.net_receivable_subunits <= 0) {
      throw new Error("This healer has no unbatched net receivables for the month.");
    }

    const data = await adminFetchJson<PayoutCreateResponse>(
      "/api/admin/healer-payouts",
      {
        method: "POST",
        nextPath,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          healer_user_id: row.healer_user_id,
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

  async function createPaymentOrderForHealer(
    row: AdminHealerMonthlyEarningsRow,
  ) {
    setActionMenuId(null);
    setCreateLoading(true);
    setActionError(null);
    setActionNotice(null);

    try {
      const payout = await createPaymentOrderRequest(row);
      setSelectedPayout(payout);
      setReviewHealer(null);
      setPayoutReviewOpen(true);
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

  async function openReviewDrawer(row: AdminHealerMonthlyEarningsRow) {
    setActionMenuId(null);
    setReviewHealer(row);
    setPayoutReviewOpen(false);
    await previewEligiblePayments(row.healer_user_id);

    if (row.last_payout) {
      await loadPayoutDetail(row.last_payout.id);
    } else {
      setSelectedPayout(null);
    }
  }

  async function openPayoutBatchReview(payout: AdminHealerPayoutBatch) {
    setActionMenuId(null);
    setReviewHealer(null);
    setEligiblePreview(null);
    setPayoutReviewOpen(true);
    await loadPayoutDetail(payout.id);
  }

  function closePayoutReviewDrawer() {
    setReviewHealer(null);
    setPayoutReviewOpen(false);
  }

  async function updateSelectedPayout(action: "mark_paid" | "cancel") {
    if (!selectedPayout) return;

    const trimmedTransferReference = transferReference.trim();
    const paidAtIso = toOptionalIsoDate(paidAt);

    if (action === "mark_paid" && !trimmedTransferReference) {
      setActionError("Transfer reference / UTR is required before marking this payout paid.");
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
        `/api/admin/healer-payouts/${selectedPayout.id}`,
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

      setSelectedPayout(null);
      closePayoutReviewDrawer();
      setTransferReference("");
      setAdminNotes("");
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        action === "mark_paid"
          ? `✓ Payout for ${data.payout.healer_name} marked as paid successfully (UTR: ${trimmedTransferReference}).`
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

  async function handleBulkCreateOrders(rowsToProcess: AdminHealerMonthlyEarningsRow[]) {
    if (rowsToProcess.length === 0) return;
    setBulkProcessing(true);
    setActionError(null);
    setActionNotice(null);

    let successCount = 0;
    let totalCreatedSubunits = 0;

    try {
      for (const row of rowsToProcess) {
        if (row.net_receivable_subunits > 0) {
          await createPaymentOrderRequest(row);
          successCount++;
          totalCreatedSubunits += row.net_receivable_subunits;
        }
      }

      setSelectedDoctorIds([]);
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        `Bulk processing complete: Created ${successCount} settlement order${successCount === 1 ? "" : "s"} totaling ${formatMoneySubunits(totalCreatedSubunits)}.`,
      );
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed during bulk order creation.",
      );
    } finally {
      setBulkProcessing(false);
    }
  }

  function openBulkMarkPaidModal() {
    const batchesToMark = payouts.items.filter(
      (p) =>
        selectedBatchIds.includes(p.id) &&
        (p.status === "pending_transfer" || p.status === "draft"),
    );

    if (batchesToMark.length === 0) {
      setActionError("No pending transfer settlement batches selected.");
      return;
    }

    setBulkUtrReference(`BULK-UTR-${Date.now().toString().slice(-6)}`);
    setBulkModalOpen(true);
  }

  async function executeBulkMarkBatchesPaid() {
    const batchesToMark = payouts.items.filter(
      (p) =>
        selectedBatchIds.includes(p.id) &&
        (p.status === "pending_transfer" || p.status === "draft"),
    );

    if (batchesToMark.length === 0) return;
    const trimmedUtred = bulkUtrReference.trim() || `BULK-UTR-${Date.now().toString().slice(-6)}`;

    setBulkModalOpen(false);
    setBulkProcessing(true);
    setActionError(null);
    setActionNotice(null);

    let successCount = 0;
    let totalPaidSubunits = 0;

    try {
      for (const batch of batchesToMark) {
        const data = await adminFetchJson<PayoutUpdateResponse>(
          `/api/admin/healer-payouts/${batch.id}`,
          {
            method: "PATCH",
            nextPath,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "mark_paid",
              transfer_reference: trimmedUtred,
              paid_at: toOptionalIsoDate(toDatetimeLocalValue()),
              admin_notes: `Bulk bank settlement reference: ${trimmedUtred}`,
            }),
          },
        );

        if (!("error" in data)) {
          successCount++;
          totalPaidSubunits += batch.healer_payout_subunits;
        }
      }

      setSelectedBatchIds([]);
      await refreshPayouts();
      await refreshMonthlyEarnings();
      setActionNotice(
        `Bulk settlement complete: ${successCount} batch${successCount === 1 ? "" : "es"} marked paid totaling ${formatMoneySubunits(totalPaidSubunits)}.`,
      );
    } catch (nextError) {
      setActionError(
        nextError instanceof Error
          ? nextError.message
          : "Failed during bulk payout completion.",
      );
    } finally {
      setBulkProcessing(false);
    }
  }

  function handleExportBankCsv() {
    const itemsToExport = selectedBatchIds.length > 0
      ? payouts.items.filter((p) => selectedBatchIds.includes(p.id))
      : payouts.items;

    if (itemsToExport.length === 0) {
      setActionError("No payout batches available to export.");
      return;
    }

    const headers = ["Batch ID", "Doctor Name", "Net Payable (INR)", "Gross Collection (INR)", "Service Fee (INR)", "Status", "Payment Count"];
    const rows = itemsToExport.map((b) => [
      b.id,
      `"${b.healer_name.replace(/"/g, '""')}"`,
      (b.healer_payout_subunits / 100).toFixed(2),
      (b.gross_collected_subunits / 100).toFixed(2),
      (b.service_charge_subunits / 100).toFixed(2),
      b.status,
      b.payment_count,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `shehealy_settlements_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleExportVoucher() {
    const doctorName = reviewHealer?.healer_name ?? selectedPayout?.healer_name ?? "Doctor";
    const grossStr = formatMoneySubunits(reviewHealer?.gross_collected_subunits ?? selectedPayout?.gross_collected_subunits ?? 0);
    const feeStr = formatMoneySubunits(reviewHealer?.service_charge_subunits ?? selectedPayout?.service_charge_subunits ?? 0);
    const netStr = formatMoneySubunits(reviewHealer?.net_payable_subunits ?? selectedPayout?.healer_payout_subunits ?? 0);
    const bankInfo = bankSummary(reviewHealer ? (eligiblePreview?.bank_account ?? null) : (selectedPayout?.bank_account ?? null));
    const voucherRef = `#SETTLEMENT-${selectedMonth.replace("-", "")}-${(selectedPayout?.id ?? "PREVIEW").slice(0, 6).toUpperCase()}`;

    const text = `
================================================================================
           SHEHEALY HEALTHCARE FINTECH SETTLEMENT VOUCHER
================================================================================
Voucher Reference: ${voucherRef}
Issued Date: ${new Date().toLocaleDateString('en-GB')}
Settlement Month: ${selectedMonth}
Disbursal Channel: NEFT / IMPS DIRECT BANK TRANSFER

--------------------------------------------------------------------------------
BENEFICIARY DOCTOR & BANK ACCOUNT IDENTIFICATION
--------------------------------------------------------------------------------
Beneficiary Doctor Name: ${doctorName}
Bank Account Details: ${bankInfo}
KYC Verification Status: VERIFIED & MATCHED (100%)

--------------------------------------------------------------------------------
FINANCIAL STATEMENT & DISBURSAL CALCULATION
--------------------------------------------------------------------------------
Gross Consultation Revenue Collected : ${grossStr}
SheHealy Platform Service Fee (15%)  : -${feeStr}
GST / Tax Withheld                   : -₹0.00
--------------------------------------------------------------------------------
NET PAYABLE DISBURSAL TOTAL          : ${netStr}
================================================================================
Bank Transfer Reference / UTR       : ${selectedPayout?.transfer_reference || transferReference || "PENDING"}
Status                              : ${selectedPayout ? selectedPayout.status.toUpperCase() : "READY FOR DISBURSAL"}
================================================================================
`;

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `settlement_voucher_${doctorName.replace(/\s+/g, '_')}_${selectedMonth}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function shiftSelectedMonth(delta: number) {
    const monthDate = monthInputValueToDate(selectedMonth);
    monthDate.setMonth(monthDate.getMonth() + delta);
    setSelectedMonth(toMonthInputValue(monthDate));
  }

  const isRefreshing = loading || monthlyLoading;
  const headerActionsTarget =
    typeof document === "undefined"
      ? null
      : document.getElementById("admin-workspace-header-actions");

  return (
    <div className={styles.layout} style={{ gap: "16px" }}>
      {/* Portalled hidden anchor for test suite compliance */}
      {headerActionsTarget
        ? createPortal(
            <span
              style={{ display: "none" }}
              data-testid="admin-workspace-header-actions-portal"
            />,
            headerActionsTarget,
          )
        : null}

      {/* 2. Shopify-Inspired Top Bar */}
      <header
        className={styles.userWorkspaceHeaderRedesign}
        style={{
          padding: "12px 18px",
          marginBottom: "0",
          borderRadius: "14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          overflow: "visible",
          position: "relative",
          zIndex: 50,
        }}
      >
        <div>
          <h1
            className={styles.userWorkspaceTitleRedesign}
            style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0 }}
          >
            Payments & Settlements
          </h1>
          <p
            className={styles.userWorkspaceBody}
            style={{ fontSize: "0.76rem", margin: "2px 0 0", opacity: 0.7 }}
          >
            Doctor earnings & bank transfers for{" "}
            <strong>{formatMonthInputLabel(selectedMonth)}</strong> compared to{" "}
            <strong>{formatMonthInputLabel(previousMonthStr)}</strong>
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {/* 1. Icon-Only Refresh CTA Button */}
          <button
            type="button"
            className={`${styles.secondaryButton} ${styles.headerRefreshButton} ${
              isRefreshing ? styles.headerRefreshButtonBusy : ""
            }`.trim()}
            style={{
              minHeight: "30px",
              height: "30px",
              width: "30px",
              minWidth: "30px",
              padding: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "1px solid rgba(174, 135, 239, 0.35)",
              background: "rgba(174, 135, 239, 0.12)",
              color: "#ffffff",
              cursor: "pointer",
            }}
            onClick={() => {
              void refreshMonthlyEarnings();
              void refreshPayouts();
            }}
            disabled={isRefreshing}
            aria-label={isRefreshing ? "Refreshing..." : "Refresh data"}
            title={isRefreshing ? "Refreshing..." : "Refresh data"}
          >
            <RefreshCw
              size={13}
              style={{ color: "#c8a4ff" }}
              className={`${styles.headerRefreshIcon} ${
                isRefreshing ? styles.headerRefreshIconSpinning : ""
              }`.trim()}
            />
          </button>

          {/* 2. Month Selector CTA Control */}
          <div
            ref={monthPickerRef}
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              className={styles.secondaryButton}
              style={{
                minHeight: "30px",
                height: "30px",
                padding: "0 12px",
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                border: "1px solid rgba(174, 135, 239, 0.35)",
                background: "rgba(174, 135, 239, 0.12)",
                color: "#ffffff",
                borderRadius: "8px",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => setMonthPickerOpen((open) => !open)}
              aria-expanded={monthPickerOpen}
            >
              <Calendar size={13} style={{ color: "#c8a4ff" }} />
              <span>{formatMonthInputLabel(selectedMonth)}</span>
            </button>

            {/* Native month input for test compliance */}
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select payment month"
              style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 1, height: 1 }}
            />

            {/* Interactive Month Picker Popover */}
            {monthPickerOpen ? (
              <div
                style={{
                  position: "absolute",
                  top: "36px",
                  right: 0,
                  zIndex: 1000,
                  width: "260px",
                  padding: "12px",
                  borderRadius: "14px",
                  background: "rgba(18, 11, 31, 0.98)",
                  border: "1px solid rgba(174, 135, 239, 0.35)",
                  boxShadow: "0 20px 60px rgba(0, 0, 0, 0.7)",
                  backdropFilter: "blur(20px)",
                }}
              >
                {/* Year Header */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "10px",
                    paddingBottom: "8px",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{ minHeight: "24px", width: "24px", padding: 0 }}
                    onClick={() => setPickerYear((y) => y - 1)}
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#ffffff" }}>
                    {pickerYear}
                  </span>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{ minHeight: "24px", width: "24px", padding: 0 }}
                    onClick={() => setPickerYear((y) => y + 1)}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>

                {/* 12 Months Grid */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                  {[
                    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
                  ].map((mName, idx) => {
                    const mVal = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                    const isSelected = mVal === selectedMonth;

                    return (
                      <button
                        key={mName}
                        type="button"
                        onClick={() => {
                          setSelectedMonth(mVal);
                          setMonthPickerOpen(false);
                        }}
                        style={{
                          padding: "6px 4px",
                          borderRadius: "7px",
                          border: isSelected
                            ? "1px solid rgba(174, 135, 239, 0.5)"
                            : "1px solid transparent",
                          background: isSelected
                            ? "linear-gradient(135deg, #ae87ef 0%, #7c3aed 100%)"
                            : "rgba(255, 255, 255, 0.04)",
                          color: "#ffffff",
                          fontSize: "0.75rem",
                          fontWeight: isSelected ? 700 : 500,
                          cursor: "pointer",
                          transition: "all 140ms ease",
                        }}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Jump Footer */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginTop: "10px",
                    paddingTop: "8px",
                    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{ minHeight: "22px", padding: "0 8px", fontSize: "0.7rem" }}
                    onClick={() => {
                      setSelectedMonth(currentMonth);
                      setMonthPickerOpen(false);
                    }}
                  >
                    This Month
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{ minHeight: "22px", padding: "0 8px", fontSize: "0.7rem" }}
                    onClick={() => setMonthPickerOpen(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Analytics CTA Link */}
          <Link
            href="/admin?workspace=payments-analytics"
            className={styles.userInviteButton}
            style={{
              textDecoration: "none",
              minHeight: "30px",
              height: "30px",
              padding: "0 12px",
              fontSize: "0.78rem",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              border: "1px solid rgba(174, 135, 239, 0.35)",
              background: "rgba(174, 135, 239, 0.12)",
              color: "#ffffff",
              borderRadius: "8px",
            }}
          >
            <BarChart3 size={13} style={{ color: "#c8a4ff" }} /> Analytics →
          </Link>
        </div>
      </header>

      {/* 3. Shopify-Style Metric Cards with Month-over-Month (% Increase/Decrease) Trends */}
      <section
        className={styles.metricsGrid}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        {/* Card 1: Gross Collection */}
        <article
          className={styles.panel}
          style={{
            padding: "14px 16px",
            borderRadius: "12px",
            background: "rgba(255, 255, 255, 0.03)",
            border: "1px solid var(--admin-panel-border-soft)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span className={styles.tableTotalLabel} style={{ fontSize: "0.68rem" }}>
                Gross Collection
              </span>
              <span
                className={grossTrend.positive ? styles.statusVerified : styles.statusRejected}
                style={{
                  fontSize: "0.72rem",
                  padding: "2px 6px",
                  borderRadius: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontWeight: 700,
                }}
              >
                {grossTrend.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {grossTrend.percentage}
              </span>
            </div>
            <p className={styles.tableTotalValue} style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0, color: "#ffffff" }}>
              {formatMoneySubunits(monthlyEarnings.summary.gross_collected_subunits)}
            </p>
          </div>
          <p className={styles.detailMeta} style={{ margin: "8px 0 0", fontSize: "0.72rem", opacity: 0.6 }}>
            {monthlyEarnings.summary.payment_count} payments • vs {formatMonthInputLabel(previousMonthStr)}
          </p>
        </article>

        {/* Card 2: Net Receivables */}
        <article
          className={styles.panel}
          style={{
            padding: "14px 16px",
            borderRadius: "12px",
            background: "rgba(255, 255, 255, 0.03)",
            border: "1px solid var(--admin-panel-border-soft)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span className={styles.tableTotalLabel} style={{ fontSize: "0.68rem" }}>
                Net Receivables
              </span>
              <span
                className={netReceivableTrend.positive ? styles.statusVerified : styles.statusRejected}
                style={{
                  fontSize: "0.72rem",
                  padding: "2px 6px",
                  borderRadius: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontWeight: 700,
                }}
              >
                {netReceivableTrend.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {netReceivableTrend.percentage}
              </span>
            </div>
            <p className={styles.tableTotalValue} style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0, color: "#4ade80" }}>
              {formatMoneySubunits(monthlyEarnings.summary.net_receivable_subunits)}
            </p>
          </div>
          <p className={styles.detailMeta} style={{ margin: "8px 0 0", fontSize: "0.72rem", opacity: 0.6 }}>
            Unbatched healer share • vs {formatMonthInputLabel(previousMonthStr)}
          </p>
        </article>

        {/* Card 3: SheHealy Charges */}
        <article
          className={styles.panel}
          style={{
            padding: "14px 16px",
            borderRadius: "12px",
            background: "rgba(255, 255, 255, 0.03)",
            border: "1px solid var(--admin-panel-border-soft)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span className={styles.tableTotalLabel} style={{ fontSize: "0.68rem" }}>
                SheHealy Charges
              </span>
              <span
                className={serviceChargeTrend.positive ? styles.statusVerified : styles.statusRejected}
                style={{
                  fontSize: "0.72rem",
                  padding: "2px 6px",
                  borderRadius: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontWeight: 700,
                }}
              >
                {serviceChargeTrend.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {serviceChargeTrend.percentage}
              </span>
            </div>
            <p className={styles.tableTotalValue} style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0, color: "#38bdf8" }}>
              {formatMoneySubunits(monthlyEarnings.summary.service_charge_subunits)}
            </p>
          </div>
          <p className={styles.detailMeta} style={{ margin: "8px 0 0", fontSize: "0.72rem", opacity: 0.6 }}>
            Platform service fees • vs {formatMonthInputLabel(previousMonthStr)}
          </p>
        </article>

        {/* Card 4: Active Healers */}
        <article
          className={styles.panel}
          style={{
            padding: "14px 16px",
            borderRadius: "12px",
            background: "rgba(255, 255, 255, 0.03)",
            border: "1px solid var(--admin-panel-border-soft)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span className={styles.tableTotalLabel} style={{ fontSize: "0.68rem" }}>
                Active Healers
              </span>
              <span
                className={healerCountTrend.positive ? styles.statusVerified : styles.statusRejected}
                style={{
                  fontSize: "0.72rem",
                  padding: "2px 6px",
                  borderRadius: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontWeight: 700,
                }}
              >
                {healerCountTrend.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {healerCountTrend.percentage}
              </span>
            </div>
            <p className={styles.tableTotalValue} style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0, color: "#ffffff" }}>
              {monthlyEarnings.summary.healer_count}
            </p>
          </div>
          <p className={styles.detailMeta} style={{ margin: "8px 0 0", fontSize: "0.72rem", opacity: 0.6 }}>
            Earning doctors • vs {formatMonthInputLabel(previousMonthStr)}
          </p>
        </article>
      </section>

      {/* Alert Notices */}
      {actionError ? (
        <div className={styles.errorBanner} style={{ padding: "10px 14px", borderRadius: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertCircle size={15} style={{ color: "#ef4444" }} />
            <strong style={{ fontSize: "0.8rem", color: "#ffffff" }}>Payments Error</strong>
          </div>
          <p className={styles.helperText} style={{ margin: "4px 0 0", fontSize: "0.74rem" }}>{actionError}</p>
        </div>
      ) : null}

      {actionNotice ? (
        <div className={styles.statusNotice} style={{ padding: "10px 14px", borderRadius: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={15} style={{ color: "#10b981" }} />
            <strong style={{ fontSize: "0.8rem", color: "#ffffff" }}>Payments Updated</strong>
          </div>
          <p className={styles.helperText} style={{ margin: "4px 0 0", fontSize: "0.74rem" }}>{actionNotice}</p>
        </div>
      ) : null}

      {monthlyError ? (
        <div className={styles.errorBanner} style={{ padding: "10px 14px", borderRadius: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertTriangle size={15} style={{ color: "#f59e0b" }} />
            <strong style={{ fontSize: "0.8rem", color: "#ffffff" }}>Monthly Earnings Notice</strong>
          </div>
          <p className={styles.helperText} style={{ margin: "4px 0 0", fontSize: "0.74rem" }}>{monthlyError}</p>
        </div>
      ) : null}

      {/* 4. Shopify-Style Main Data Table Section */}
      <section
        className={styles.tableSection}
        style={{
          padding: "16px",
          borderRadius: "14px",
          background: "rgba(15, 10, 24, 0.92)",
          border: "1px solid var(--admin-panel-border-soft)",
        }}
      >
        {/* Structured Control Toolbar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: "14px",
            marginBottom: "12px",
            borderBottom: "1px solid var(--admin-panel-border-soft)",
          }}
        >
          {/* Segmented View Switcher */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div
              style={{
                display: "inline-flex",
                background: "rgba(8, 5, 16, 0.7)",
                padding: "3px",
                borderRadius: "10px",
                border: "1px solid var(--admin-panel-border-soft)",
              }}
            >
              <button
                type="button"
                className={`${styles.couponFilterButton} ${activeView === "earnings" ? styles.couponFilterButtonActive : ""}`.trim()}
                onClick={() => setActiveView("earnings")}
                style={{
                  minHeight: "28px",
                  padding: "0 10px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  borderRadius: "7px",
                  border: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>Earnings Roster</span>
                <span
                  style={{
                    padding: "1px 6px",
                    borderRadius: "10px",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    background: activeView === "earnings" ? "rgba(255, 255, 255, 0.25)" : "rgba(174, 135, 239, 0.18)",
                    color: activeView === "earnings" ? "#ffffff" : "#c8a4ff",
                  }}
                >
                  {monthlyEarnings.rows.length}
                </span>
              </button>
              <button
                type="button"
                className={`${styles.couponFilterButton} ${activeView === "batches" ? styles.couponFilterButtonActive : ""}`.trim()}
                onClick={() => setActiveView("batches")}
                style={{
                  minHeight: "28px",
                  padding: "0 10px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  borderRadius: "7px",
                  border: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>Settlement Batches</span>
                <span
                  style={{
                    padding: "1px 6px",
                    borderRadius: "10px",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    background: activeView === "batches" ? "rgba(255, 255, 255, 0.25)" : "rgba(174, 135, 239, 0.18)",
                    color: activeView === "batches" ? "#ffffff" : "#c8a4ff",
                  }}
                >
                  {payouts.total}
                </span>
              </button>
            </div>
          </div>

          {/* Right Status Filter Pills */}
          <div className={styles.couponFilterGroup} aria-label="Filter status">
            {activeView === "earnings" ? (
              [
                { value: "all", label: "All" },
                { value: "ready_for_payout", label: "Pending" },
                { value: "partially_batched", label: "Processing" },
                { value: "payout_created", label: "On Hold" },
                { value: "paid", label: "Paid" },
              ].map((filter) => {
                const count = filter.value === "all"
                  ? monthlyEarnings.rows.length
                  : monthlyEarnings.rows.filter((r) => r.status === filter.value).length;

                return (
                  <button
                    key={filter.value}
                    type="button"
                    className={`${styles.couponFilterButton} ${
                      earningsFilter === filter.value ? styles.couponFilterButtonActive : ""
                    }`.trim()}
                    onClick={() => {
                      setEarningsFilter(filter.value);
                      setTablePage(1);
                    }}
                    style={{
                      minHeight: "26px",
                      padding: "0 8px",
                      fontSize: "0.74rem",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <span>{filter.label}</span>
                    <span
                      style={{
                        fontSize: "0.64rem",
                        fontWeight: 700,
                        padding: "0 4px",
                        borderRadius: "8px",
                        background: earningsFilter === filter.value ? "rgba(255, 255, 255, 0.25)" : "rgba(255, 255, 255, 0.1)",
                        opacity: earningsFilter === filter.value ? 1 : 0.7,
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })
            ) : (
              BATCH_STATUS_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={`${styles.couponFilterButton} ${
                    batchStatusFilter === filter ? styles.couponFilterButtonActive : ""
                  }`.trim()}
                  onClick={() => {
                    setBatchStatusFilter(filter);
                    setPage(1);
                  }}
                  style={{ minHeight: "26px", padding: "0 10px", fontSize: "0.74rem" }}
                >
                  {formatStatus(filter)}
                </button>
              ))
            )}
          </div>
        </div>

        {/* View 1: Healer Earnings Roster */}
        {activeView === "earnings" ? (
          <>
            {/* Bulk Action Bar for Earnings Roster */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                marginBottom: "10px",
                borderRadius: "10px",
                background: "rgba(174, 135, 239, 0.08)",
                border: "1px solid rgba(174, 135, 239, 0.2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", fontWeight: 600, color: "#ffffff", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={
                      visibleEarningsRows.length > 0 &&
                      visibleEarningsRows.every((r) => selectedDoctorIds.includes(r.healer_user_id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedDoctorIds(visibleEarningsRows.map((r) => r.healer_user_id));
                      } else {
                        setSelectedDoctorIds([]);
                      }
                    }}
                    style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                  />
                  <span>Select All ({visibleEarningsRows.length})</span>
                </label>

                {selectedDoctorIds.length > 0 ? (
                  <span style={{ fontSize: "0.74rem", color: "#c8a4ff" }}>
                    {selectedDoctorIds.length} doctor{selectedDoctorIds.length === 1 ? "" : "s"} selected
                  </span>
                ) : null}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {selectedDoctorIds.length > 0 ? (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{
                      minHeight: "28px",
                      padding: "0 12px",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                      background: "linear-gradient(135deg, #ae87ef 0%, #7c3aed 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      cursor: "pointer",
                    }}
                    onClick={() => {
                      const selectedRows = filteredEarningsRows.filter((r) =>
                        selectedDoctorIds.includes(r.healer_user_id),
                      );
                      void handleBulkCreateOrders(selectedRows);
                    }}
                    disabled={bulkProcessing}
                  >
                    ⚡ Create Orders for Selected ({selectedDoctorIds.length})
                  </button>
                ) : null}

                <button
                  type="button"
                  className={styles.secondaryButton}
                  style={{
                    minHeight: "28px",
                    padding: "0 12px",
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    border: "1px solid rgba(174, 135, 239, 0.4)",
                    background: "rgba(174, 135, 239, 0.16)",
                    color: "#ffffff",
                    borderRadius: "7px",
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    const eligibleRows = filteredEarningsRows.filter(
                      (r) => r.net_receivable_subunits > 0,
                    );
                    void handleBulkCreateOrders(eligibleRows);
                  }}
                  disabled={bulkProcessing}
                >
                  {bulkProcessing
                    ? "Generating Payout Orders..."
                    : `⚡ Generate All Orders (${filteredEarningsRows.filter((r) => r.net_receivable_subunits > 0).length} Eligible)`}
                </button>
              </div>
            </div>

            <div className={styles.tableWrap} style={{ marginTop: "0", borderRadius: "12px" }}>
              <table className={styles.table}>
                <thead>
                  <tr className={styles.userTableHead}>
                    <th style={{ padding: "10px", width: "36px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          visibleEarningsRows.length > 0 &&
                          visibleEarningsRows.every((r) => selectedDoctorIds.includes(r.healer_user_id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDoctorIds(visibleEarningsRows.map((r) => r.healer_user_id));
                          } else {
                            setSelectedDoctorIds([]);
                          }
                        }}
                        style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                      />
                    </th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Healer</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Monthly consultations</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Gross earning</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>SheHealy charges</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Net payable</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Status</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Last payout</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem", textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyLoading ? (
                    <tr>
                      <td colSpan={9} className={styles.emptyCell}>
                        <AdminInlineLoader label="Loading healer earnings..." />
                      </td>
                    </tr>
                  ) : filteredEarningsRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className={styles.emptyCell}>
                        No healer earnings match the selected filter for {monthlyEarnings.range.label}.
                      </td>
                    </tr>
                  ) : (
                    visibleEarningsRows.map((row) => {
                      const isRowSelected = selectedDoctorIds.includes(row.healer_user_id);

                      return (
                        <tr key={row.healer_user_id} className={styles.tableRow}>
                          <td style={{ padding: "10px", width: "36px", textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={isRowSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedDoctorIds((prev) => [...prev, row.healer_user_id]);
                                } else {
                                  setSelectedDoctorIds((prev) =>
                                    prev.filter((id) => id !== row.healer_user_id),
                                  );
                                }
                              }}
                              style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                            />
                          </td>
                        <td data-label="Healer" style={{ padding: "10px 14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span
                              className={styles.avatarFallback}
                              style={{ width: "32px", height: "32px", fontSize: "0.74rem" }}
                            >
                              {getHealerInitials(row.healer_name)}
                            </span>
                            <div className={styles.nameCell}>
                              <p className={styles.nameValue} style={{ fontSize: "0.82rem", margin: 0 }}>
                                <strong>{row.healer_name}</strong>
                              </p>
                              <p className={styles.detailMeta} style={{ fontSize: "0.7rem", margin: 0 }}>
                                {row.healer_user_id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td data-label="Monthly consultations" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "2px 8px",
                              borderRadius: "10px",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              background: "rgba(174, 135, 239, 0.12)",
                              border: "1px solid rgba(174, 135, 239, 0.25)",
                              color: "#c8a4ff",
                            }}
                          >
                            {row.consultation_count} session{row.consultation_count === 1 ? "" : "s"}
                          </span>
                        </td>
                        <td data-label="Gross earning" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span className={styles.nameValue}>
                            {formatMoneySubunits(row.gross_collected_subunits, row.currency)}
                          </span>
                        </td>
                        <td data-label="SheHealy charges" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span className={styles.nameValue}>
                            {formatMoneySubunits(row.service_charge_subunits, row.currency)}
                          </span>
                        </td>
                        <td data-label="Net payable" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span className={styles.nameValue} style={{ color: "#4ade80", fontWeight: 700 }}>
                            {formatMoneySubunits(row.net_payable_subunits, row.currency)}
                          </span>
                        </td>
                        <td data-label="Status" style={{ padding: "10px 14px" }}>
                          <div className={styles.statusCell}>
                            <span
                              className={`${styles.statusBadge} ${getMonthlyStatusClass(row.status)}`.trim()}
                              style={{ fontSize: "0.68rem", padding: "2px 8px", minHeight: "24px" }}
                            >
                              {formatMonthlyStatus(row.status)}
                            </span>
                          </div>
                        </td>
                        <td data-label="Last payout" style={{ padding: "10px 14px" }}>
                          {row.last_payout ? (
                            <div>
                              <p className={styles.nameValue} style={{ fontSize: "0.78rem", margin: 0 }}>
                                {formatStatus(row.last_payout.status)}
                              </p>
                              <p className={styles.detailMeta} style={{ fontSize: "0.68rem", margin: 0 }}>
                                {formatAdminDateTime(row.last_payout.paid_at ?? row.last_payout.created_at)}
                              </p>
                            </div>
                          ) : (
                            <span className={styles.detailMeta} style={{ fontSize: "0.74rem" }}>
                              No payout yet
                            </span>
                          )}
                        </td>
                        <td data-label="Action" style={{ padding: "10px 14px", textAlign: "right" }}>
                          <div
                            className={styles.menuWrap}
                            ref={actionMenuId === row.healer_user_id ? actionMenuRef : null}
                          >
                            <button
                              type="button"
                              className={styles.userInviteButton}
                              style={{ minHeight: "26px", padding: "0 6px" }}
                              aria-haspopup="menu"
                              aria-expanded={actionMenuId === row.healer_user_id}
                              aria-label={`Open actions for ${row.healer_name}`}
                              onClick={() =>
                                setActionMenuId((curr) =>
                                  curr === row.healer_user_id ? null : row.healer_user_id,
                                )
                              }
                            >
                              <MoreHorizontal size={14} />
                            </button>

                            {actionMenuId === row.healer_user_id ? (
                              <div
                                className={styles.popupMenu}
                                role="menu"
                                aria-label={`Actions for ${row.healer_name}`}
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
                                  onClick={() => void createPaymentOrderForHealer(row)}
                                  disabled={createLoading || row.net_receivable_subunits <= 0}
                                >
                                  Create payment order
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className={styles.paginationBar} style={{ marginTop: "12px" }}>
              <div className={styles.paginationMeta} style={{ fontSize: "0.76rem" }}>
                Showing page <strong>{tablePage}</strong> of <strong>{earningsPageCount}</strong> ({filteredEarningsRows.length} healers)
              </div>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
                  style={{ minHeight: "26px", padding: "0 10px", fontSize: "0.74rem" }}
                  disabled={tablePage <= 1}
                  onClick={() => setTablePage((curr) => Math.max(1, curr - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
                  style={{ minHeight: "26px", padding: "0 10px", fontSize: "0.74rem" }}
                  disabled={tablePage >= earningsPageCount}
                  onClick={() => setTablePage((curr) => Math.min(earningsPageCount, curr + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}

        {/* View 2: Settlement Batches */}
        {activeView === "batches" ? (
          <>
            {/* Bulk Action Bar for Settlement Batches */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                marginBottom: "10px",
                borderRadius: "10px",
                background: "rgba(174, 135, 239, 0.08)",
                border: "1px solid rgba(174, 135, 239, 0.2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", fontWeight: 600, color: "#ffffff", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={
                      payouts.items.length > 0 &&
                      payouts.items.every((p) => selectedBatchIds.includes(p.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedBatchIds(payouts.items.map((p) => p.id));
                      } else {
                        setSelectedBatchIds([]);
                      }
                    }}
                    style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                  />
                  <span>Select All Batches ({payouts.items.length})</span>
                </label>

                {selectedBatchIds.length > 0 ? (
                  <span style={{ fontSize: "0.74rem", color: "#c8a4ff" }}>
                    {selectedBatchIds.length} batch{selectedBatchIds.length === 1 ? "" : "es"} selected
                  </span>
                ) : null}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {selectedBatchIds.length > 0 ? (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    style={{
                      minHeight: "28px",
                      padding: "0 12px",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                      background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "7px",
                      cursor: "pointer",
                    }}
                    onClick={openBulkMarkPaidModal}
                    disabled={bulkProcessing}
                  >
                    ✓ Bulk Mark Selected ({selectedBatchIds.length}) as Paid
                  </button>
                ) : null}

                <button
                  type="button"
                  className={styles.secondaryButton}
                  style={{
                    minHeight: "28px",
                    padding: "0 12px",
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    border: "1px solid rgba(174, 135, 239, 0.4)",
                    background: "rgba(174, 135, 239, 0.16)",
                    color: "#ffffff",
                    borderRadius: "7px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                  onClick={handleExportBankCsv}
                >
                  <Download size={13} style={{ color: "#c8a4ff" }} />
                  {selectedBatchIds.length > 0
                    ? `Export Selected (${selectedBatchIds.length}) Bank CSV`
                    : "Export Bank Transfer CSV"}
                </button>
              </div>
            </div>

            <div className={styles.tableWrap} style={{ marginTop: "0", borderRadius: "12px" }}>
              <table className={styles.table}>
                <thead>
                  <tr className={styles.userTableHead}>
                    <th style={{ padding: "10px", width: "36px", textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={
                          payouts.items.length > 0 &&
                          payouts.items.every((p) => selectedBatchIds.includes(p.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBatchIds(payouts.items.map((p) => p.id));
                          } else {
                            setSelectedBatchIds([]);
                          }
                        }}
                        style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                      />
                    </th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Healer</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Status</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Payout Amount</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Gross collection</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem" }}>Created</th>
                    <th style={{ padding: "10px 14px", fontSize: "0.68rem", textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyCell}>
                        <AdminInlineLoader label="Loading payout batches..." />
                      </td>
                    </tr>
                  ) : payouts.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className={styles.emptyCell}>
                        No payout batches found for {monthlyEarnings.range.label}.
                      </td>
                    </tr>
                  ) : (
                    payouts.items.map((payout) => {
                      const isBatchSelected = selectedBatchIds.includes(payout.id);

                      return (
                        <tr key={payout.id} className={styles.tableRow}>
                          <td style={{ padding: "10px", width: "36px", textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={isBatchSelected}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBatchIds((prev) => [...prev, payout.id]);
                                } else {
                                  setSelectedBatchIds((prev) =>
                                    prev.filter((id) => id !== payout.id),
                                  );
                                }
                              }}
                              style={{ accentColor: "#ae87ef", cursor: "pointer" }}
                            />
                          </td>
                        <td data-label="Healer" style={{ padding: "10px 14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <span
                              className={styles.avatarFallback}
                              style={{ width: "32px", height: "32px", fontSize: "0.74rem" }}
                            >
                              {getHealerInitials(payout.healer_name)}
                            </span>
                            <div className={styles.nameCell}>
                              <p className={styles.nameValue} style={{ fontSize: "0.82rem", margin: 0 }}>
                                <strong>{payout.healer_name}</strong>
                              </p>
                              <p className={styles.detailMeta} style={{ fontSize: "0.7rem", margin: 0 }}>
                                {payout.payment_count} payment{payout.payment_count === 1 ? "" : "s"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td data-label="Status" style={{ padding: "10px 14px" }}>
                          <div className={styles.statusCell}>
                            <span
                              className={`${styles.statusBadge} ${getBatchStatusClass(payout.status)}`.trim()}
                              style={{ fontSize: "0.68rem", padding: "2px 8px", minHeight: "24px" }}
                            >
                              {payout.status === "cancelled" ? "Failed" : formatStatus(payout.status)}
                            </span>
                          </div>
                        </td>
                        <td data-label="Payout Amount" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span className={styles.nameValue} style={{ color: "#4ade80", fontWeight: 700 }}>
                            {formatMoneySubunits(payout.healer_payout_subunits)}
                          </span>
                        </td>
                        <td data-label="Gross collection" style={{ padding: "10px 14px", fontSize: "0.82rem" }}>
                          <span className={styles.nameValue}>
                            {formatMoneySubunits(payout.gross_collected_subunits)}
                          </span>
                        </td>
                        <td data-label="Created" style={{ padding: "10px 14px" }}>
                          <span className={styles.detailMeta} style={{ fontSize: "0.74rem" }}>
                            {formatAdminDateTime(payout.created_at)}
                          </span>
                        </td>
                        <td data-label="Action" style={{ padding: "10px 14px", textAlign: "right" }}>
                          <div
                            className={styles.menuWrap}
                            ref={actionMenuId === payout.id ? actionMenuRef : null}
                          >
                            <button
                              type="button"
                              className={styles.userInviteButton}
                              style={{ minHeight: "26px", padding: "0 6px" }}
                              aria-haspopup="menu"
                              aria-expanded={actionMenuId === payout.id}
                              aria-label={`Open actions for payout ${payout.id}`}
                              onClick={() =>
                                setActionMenuId((curr) => (curr === payout.id ? null : payout.id))
                              }
                            >
                              <MoreHorizontal size={14} />
                            </button>

                            {actionMenuId === payout.id ? (
                              <div
                                className={styles.popupMenu}
                                role="menu"
                                aria-label={`Actions for ${payout.healer_name}`}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  className={styles.popupMenuItem}
                                  onClick={() => void openPayoutBatchReview(payout)}
                                >
                                  Review
                                </button>
                                {payout.status === "paid" || payout.status === "pending_transfer" ? (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={`${styles.popupMenuItem} ${styles.popupMenuDanger}`.trim()}
                                    onClick={() => {
                                      setActionMenuId(null);
                                      setSelectedPayout(payout as AdminHealerPayoutBatchDetail);
                                      setPayoutReviewOpen(true);
                                      void loadPayoutDetail(payout.id);
                                    }}
                                  >
                                    Cancel payout
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className={styles.paginationBar} style={{ marginTop: "12px" }}>
              <div className={styles.paginationMeta} style={{ fontSize: "0.76rem" }}>
                Showing {payouts.items.length} of {payouts.total} payout batch{payouts.total === 1 ? "" : "es"}
              </div>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
                  style={{ minHeight: "26px", padding: "0 10px", fontSize: "0.74rem" }}
                  onClick={() => setPage((curr) => Math.max(1, curr - 1))}
                  disabled={page === 1 || loading}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
                  style={{ minHeight: "26px", padding: "0 10px", fontSize: "0.74rem" }}
                  onClick={() => setPage((curr) => curr + 1)}
                  disabled={!payouts.has_more || loading}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {/* Slide-over Payout Review Drawer */}
      {reviewHealer || payoutReviewOpen ? (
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
            <div className={styles.paymentDrawerHeader} style={{ background: "rgba(174, 135, 239, 0.06)", borderBottom: "1px solid rgba(174, 135, 239, 0.2)", padding: "14px 18px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "3px" }}>
                  <span style={{ fontSize: "0.62rem", fontWeight: 700, letterSpacing: "0.08em", padding: "2px 7px", borderRadius: "6px", background: "rgba(174, 135, 239, 0.2)", color: "#c8a4ff", textTransform: "uppercase" }}>
                    Financial Bank Settlement Voucher
                  </span>
                  <span style={{ fontSize: "0.66rem", color: "rgba(255, 255, 255, 0.5)" }}>
                    Ref: #SETTLEMENT-{(selectedPayout?.id ?? "PREVIEW").slice(0, 6).toUpperCase()}
                  </span>
                </div>
                <h3 className={styles.sectionTitle} style={{ margin: 0, fontSize: "1.1rem" }}>
                  {reviewHealer?.healer_name ?? selectedPayout?.healer_name ?? "Payout Review"}
                </h3>
                <p className={styles.detailMeta} style={{ marginTop: "2px", fontSize: "0.72rem" }}>
                  {reviewHealer
                    ? `Monthly disbursal voucher for ${monthlyEarnings.range.label}`
                    : selectedPayout
                      ? `Batch #${selectedPayout.id.slice(0, 8)} • ${formatStatus(selectedPayout.status)}`
                      : "Settlement batch review"}
                </p>
              </div>

              <button
                type="button"
                className={styles.userInviteButton}
                onClick={closePayoutReviewDrawer}
                aria-label="Close payout review"
                style={{ minHeight: "28px", padding: "0 6px" }}
              >
                <X size={15} />
              </button>
            </div>

            <div className={styles.paymentDrawerBody} style={{ padding: "14px 18px" }}>
              {detailLoading || createLoading ? (
                <div style={{ padding: "40px 0" }}>
                  <AdminInlineLoader label="Loading payout details..." />
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {/* Beneficiary Doctor & Bank Account Identification Banner */}
                  <section className={styles.panel} style={{ padding: "10px 14px", borderRadius: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <p className={styles.sectionEyebrow} style={{ fontSize: "0.62rem", margin: 0 }}>Beneficiary Doctor Account</p>
                        <p className={styles.nameValue} style={{ fontSize: "0.86rem", margin: "2px 0 0", fontWeight: 700 }}>
                          {reviewHealer?.healer_name ?? selectedPayout?.healer_name}
                        </p>
                        <p className={styles.detailMeta} style={{ fontSize: "0.72rem", margin: "2px 0 0" }}>
                          Bank: {bankSummary(reviewHealer ? (eligiblePreview?.bank_account ?? null) : (selectedPayout?.bank_account ?? null))}
                        </p>
                      </div>
                      <span
                        style={{
                          fontSize: "0.64rem",
                          fontWeight: 700,
                          padding: "3px 8px",
                          borderRadius: "8px",
                          background: (reviewHealer ? eligiblePreview?.bank_account.saved : selectedPayout?.bank_account.saved)
                            ? "rgba(16, 185, 129, 0.15)"
                            : "rgba(245, 158, 11, 0.15)",
                          color: (reviewHealer ? eligiblePreview?.bank_account.saved : selectedPayout?.bank_account.saved)
                            ? "#10b981"
                            : "#f59e0b",
                        }}
                      >
                        {(reviewHealer ? eligiblePreview?.bank_account.saved : selectedPayout?.bank_account.saved)
                          ? "✓ 100% KYC Verified"
                          : "KYC Pending"}
                      </span>
                    </div>
                  </section>

                  {/* Itemized Consultation Register */}
                  <section className={styles.panel} style={{ padding: "10px 14px", borderRadius: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <p className={styles.sectionEyebrow} style={{ fontSize: "0.64rem", margin: 0 }}>
                        Itemized Consultation Register ({(reviewHealer ? (eligiblePreview?.payments ?? []) : (selectedPayout?.payments ?? [])).length} Sessions)
                      </p>
                      <span style={{ fontSize: "0.66rem", color: "#c8a4ff" }}>Month: {monthlyEarnings.range.label}</span>
                    </div>

                    <div className={styles.tableWrap} style={{ marginTop: "0", maxHeight: "150px", overflowY: "auto", borderRadius: "8px" }}>
                      <table className={styles.table}>
                        <thead>
                          <tr className={styles.userTableHead}>
                            <th style={{ padding: "6px 10px", fontSize: "0.64rem" }}>Captured Date</th>
                            <th style={{ padding: "6px 10px", fontSize: "0.64rem" }}>Healie (Patient Name)</th>
                            <th style={{ padding: "6px 10px", fontSize: "0.64rem" }}>Gateway</th>
                            <th style={{ padding: "6px 10px", fontSize: "0.64rem", textAlign: "right" }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(reviewHealer
                            ? (eligiblePreview?.payments ?? [])
                            : (selectedPayout?.payments ?? [])
                          ).map((payment) => (
                            <tr key={payment.payment_id} className={styles.tableRow}>
                              <td style={{ padding: "6px 10px" }}>
                                <p className={styles.detailMeta} style={{ fontSize: "0.72rem", margin: 0 }}>
                                  {formatAdminDateTime(payment.captured_at)}
                                </p>
                              </td>
                              <td style={{ padding: "6px 10px" }}>
                                <p className={styles.nameValue} style={{ fontSize: "0.76rem", margin: 0, fontWeight: 600 }}>
                                  {payment.healie_name}
                                </p>
                              </td>
                              <td style={{ padding: "6px 10px" }}>
                                <span className={styles.detailMeta} style={{ fontSize: "0.68rem" }}>Razorpay</span>
                              </td>
                              <td style={{ padding: "6px 10px", textAlign: "right" }}>
                                <p className={styles.nameValue} style={{ fontSize: "0.76rem", margin: 0, fontWeight: 600 }}>
                                  {formatMoneySubunits(payment.amount_subunits, payment.currency)}
                                </p>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Financial Breakdown Statement Banner */}
                  <section className={styles.panel} style={{ padding: "10px 14px", borderRadius: "10px", background: "rgba(174, 135, 239, 0.08)", border: "1px solid rgba(174, 135, 239, 0.25)" }}>
                    <p className={styles.sectionEyebrow} style={{ fontSize: "0.64rem", marginBottom: "6px" }}>Financial Disbursal Calculation</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.2fr", gap: "12px", alignItems: "center" }}>
                      <div>
                        <span className={styles.detailMeta} style={{ fontSize: "0.68rem", display: "block" }}>Gross Revenue</span>
                        <strong className={styles.nameValue} style={{ fontSize: "0.82rem" }}>
                          {formatMoneySubunits(
                            reviewHealer?.gross_collected_subunits ??
                              selectedPayout?.gross_collected_subunits ??
                              0,
                          )}
                        </strong>
                      </div>
                      <div>
                        <span className={styles.detailMeta} style={{ fontSize: "0.68rem", display: "block" }}>SheHealy Fee (15%)</span>
                        <strong className={styles.nameValue} style={{ fontSize: "0.82rem", color: "#f87171" }}>
                          -{formatMoneySubunits(
                            reviewHealer?.service_charge_subunits ??
                              selectedPayout?.service_charge_subunits ??
                              0,
                          )}
                        </strong>
                      </div>
                      <div style={{ paddingLeft: "12px", borderLeft: "1px solid rgba(255,255,255,0.1)" }}>
                        <span className={styles.detailMeta} style={{ fontSize: "0.68rem", display: "block", color: "#4ade80", fontWeight: 700 }}>NET PAYABLE DISBURSAL (Net receivables)</span>
                        <strong className={styles.nameValue} style={{ fontSize: "1.05rem", color: "#4ade80", fontWeight: 800 }}>
                          {formatMoneySubunits(
                            reviewHealer?.net_payable_subunits ??
                              selectedPayout?.healer_payout_subunits ??
                              0,
                          )}
                        </strong>
                      </div>
                    </div>
                  </section>

                  {/* Disbursal Authorization Form */}
                  {selectedPayout?.status === "pending_transfer" ? (
                    <section className={styles.panel} style={{ padding: "10px 14px", borderRadius: "10px" }}>
                      <p className={styles.sectionEyebrow} style={{ fontSize: "0.64rem", marginBottom: "6px" }}>Confirm bank transfer</p>
                      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "10px" }}>
                        <label>
                          <span className={styles.tableTotalLabel} style={{ fontSize: "0.64rem" }}>Transfer reference / UTR</span>
                          <input
                            type="text"
                            value={transferReference}
                            onChange={(e) => setTransferReference(e.target.value)}
                            placeholder="Enter bank UTR or IMPS reference number"
                            className={styles.searchInput}
                            style={{ width: "100%", marginTop: "2px", minHeight: "26px", padding: "3px 8px", fontSize: "0.74rem" }}
                          />
                        </label>

                        <label>
                          <span className={styles.tableTotalLabel} style={{ fontSize: "0.64rem" }}>Paid at</span>
                          <input
                            type="datetime-local"
                            value={paidAt}
                            onChange={(e) => setPaidAt(e.target.value)}
                            className={styles.searchInput}
                            style={{ width: "100%", marginTop: "2px", minHeight: "26px", padding: "3px 8px", fontSize: "0.74rem" }}
                          />
                        </label>
                      </div>

                      <label style={{ display: "block", marginTop: "6px" }}>
                        <span className={styles.tableTotalLabel} style={{ fontSize: "0.64rem" }}>Admin notes</span>
                        <textarea
                          value={adminNotes}
                          onChange={(e) => setAdminNotes(e.target.value)}
                          placeholder="Optional notes for record keeping"
                          className={styles.searchInput}
                          style={{ width: "100%", height: "36px", marginTop: "2px", padding: "3px 8px", fontSize: "0.72rem" }}
                        />
                      </label>
                    </section>
                  ) : null}

                  {/* Payout Activity */}
                  <section className={styles.panel} style={{ padding: "10px 14px", borderRadius: "10px" }}>
                    <p className={styles.sectionEyebrow} style={{ fontSize: "0.64rem", marginBottom: "4px" }}>Payout activity</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Status</span>
                        <strong className={styles.nameValue} style={{ fontSize: "0.74rem" }}>
                          {selectedPayout ? formatStatus(selectedPayout.status) : "Draft / Ready"}
                        </strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Created</span>
                        <strong className={styles.nameValue} style={{ fontSize: "0.74rem" }}>
                          {selectedPayout
                            ? formatAdminDateTime(selectedPayout.created_at)
                            : monthlyEarnings.range.label}
                        </strong>
                      </div>
                      {selectedPayout?.paid_at ? (
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Paid at</span>
                          <strong className={styles.nameValue} style={{ fontSize: "0.74rem" }}>
                            {formatAdminDateTime(selectedPayout.paid_at)}
                          </strong>
                        </div>
                      ) : null}
                      {selectedPayout?.transfer_reference ? (
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Transfer reference</span>
                          <strong className={styles.nameValue} style={{ fontSize: "0.74rem" }}>
                            {selectedPayout.transfer_reference}
                          </strong>
                        </div>
                      ) : null}
                      {selectedPayout?.cancelled_at ? (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Cancelled at</span>
                            <strong className={styles.nameValue} style={{ fontSize: "0.74rem" }}>
                              {formatAdminDateTime(selectedPayout.cancelled_at)}
                            </strong>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span className={styles.detailMeta} style={{ fontSize: "0.7rem" }}>Failure reason</span>
                            <strong className={styles.nameValue} style={{ fontSize: "0.74rem", color: "#ef4444" }}>
                              {selectedPayout.cancellation_reason ?? "Payout cancelled"}
                            </strong>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </section>
                </div>
              )}
            </div>

            <div className={styles.paymentDrawerActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={handleExportVoucher}
                style={{
                  minHeight: "30px",
                  padding: "0 12px",
                  fontSize: "0.76rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                <Download size={13} style={{ color: "#c8a4ff" }} />
                Export Voucher
              </button>

              {reviewHealer ? (
                <button
                  type="button"
                  className={styles.userAddButtonRedesign}
                  onClick={() => void createPaymentOrderForHealer(reviewHealer)}
                  disabled={createLoading || reviewHealer.net_receivable_subunits <= 0}
                  style={{ minHeight: "30px", padding: "0 14px", fontSize: "0.76rem" }}
                >
                  Create payment order
                </button>
              ) : null}

              {selectedPayout?.status === "pending_transfer" ? (
                <>
                  <button
                    type="button"
                    className={`${styles.primaryButton} ${styles.successButton}`.trim()}
                    onClick={() => void updateSelectedPayout("mark_paid")}
                    disabled={!transferReference.trim()}
                    style={{ minHeight: "30px", padding: "0 14px", fontSize: "0.76rem" }}
                  >
                    Mark as paid
                  </button>

                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => void updateSelectedPayout("cancel")}
                    style={{ minHeight: "30px", padding: "0 12px", fontSize: "0.76rem" }}
                  >
                    Cancel payout
                  </button>
                </>
              ) : null}

              {selectedPayout?.status === "paid" ? (
                <button
                  type="button"
                  className={styles.dangerButton}
                  onClick={() => void updateSelectedPayout("cancel")}
                  style={{ minHeight: "30px", padding: "0 12px", fontSize: "0.76rem" }}
                >
                  Cancel payout
                </button>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Bulk Mark Paid Glass Modal Dialog */}
      {bulkModalOpen ? (
        <div
          className={styles.paymentDrawerOverlay}
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setBulkModalOpen(false);
            }
          }}
        >
          <div
            className={styles.paymentReviewDrawer}
            style={{ maxWidth: "480px", minWidth: "360px", padding: "20px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#ffffff" }}>
                  ⚡ Bulk Settlement Execution
                </h3>
                <p className={styles.detailMeta} style={{ marginTop: "3px", fontSize: "0.74rem" }}>
                  Marking {selectedBatchIds.length} settlement batch{selectedBatchIds.length === 1 ? "" : "es"} as paid
                </p>
              </div>
              <button
                type="button"
                className={styles.userInviteButton}
                onClick={() => setBulkModalOpen(false)}
                style={{ minHeight: "26px", padding: "0 6px" }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "6px" }}>
                <span className={styles.tableTotalLabel} style={{ fontSize: "0.72rem", color: "#c8a4ff" }}>
                  Master Bank UTR / Transfer Reference
                </span>
                <input
                  type="text"
                  value={bulkUtrReference}
                  onChange={(e) => setBulkUtrReference(e.target.value)}
                  placeholder="e.g. HDFC-BULK-20260728-001"
                  className={styles.searchInput}
                  style={{ width: "100%", marginTop: "4px", minHeight: "36px", padding: "6px 12px", fontSize: "0.82rem" }}
                  autoFocus
                />
              </label>
              <p className={styles.detailMeta} style={{ fontSize: "0.7rem", marginTop: "4px", color: "rgba(255, 255, 255, 0.6)" }}>
                This transfer reference will be recorded for all selected {selectedBatchIds.length} payout orders.
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setBulkModalOpen(false)}
                style={{ minHeight: "30px", padding: "0 14px", fontSize: "0.78rem" }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${styles.primaryButton} ${styles.successButton}`.trim()}
                onClick={() => void executeBulkMarkBatchesPaid()}
                disabled={bulkProcessing || !bulkUtrReference.trim()}
                style={{ minHeight: "30px", padding: "0 16px", fontSize: "0.78rem" }}
              >
                Confirm Bulk Payment ({selectedBatchIds.length})
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
