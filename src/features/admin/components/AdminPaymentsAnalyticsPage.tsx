"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  PieChart as PieIcon,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminPortalPage.module.css";
import { adminFetchJson } from "@/src/features/admin/lib/adminFetch";
import type { AdminHealerMonthlyEarningsResponse } from "@/src/features/admin/lib/adminHealerPayouts";

type MonthlyEarningsFetchResponse =
  | AdminHealerMonthlyEarningsResponse
  | { error: string };

const PIE_COLORS = ["#ae87ef", "#38bdf8", "#f59e0b", "#4ade80", "#ec4899"];

const CHART_TOOLTIP_CONTENT_STYLE = {
  background: "rgba(18, 11, 31, 0.98)",
  border: "1px solid rgba(174, 135, 239, 0.3)",
  borderRadius: "12px",
  boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5)",
  color: "#ffffff",
  fontSize: "0.78rem",
  padding: "10px 14px",
} as const;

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

function getTrailingMonths(monthStr: string, count = 6): string[] {
  const result: string[] = [];
  const baseDate = monthInputValueToDate(monthStr);
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
    result.push(toMonthInputValue(d));
  }
  return result;
}

function calculateTrend(current: number, previous: number) {
  if (!previous || previous === 0) {
    if (current > 0) return { percentage: "+100%", positive: true, neutral: false };
    return { percentage: "0%", positive: true, neutral: true };
  }
  const diff = ((current - previous) / previous) * 100;
  const abs = Math.abs(diff).toFixed(1);
  if (diff > 0) return { percentage: `+${abs}%`, positive: true, neutral: false };
  if (diff < 0) return { percentage: `-${abs}%`, positive: false, neutral: false };
  return { percentage: "0%", positive: true, neutral: true };
}

const EMPTY_MONTHLY_EARNINGS: AdminHealerMonthlyEarningsResponse = {
  range: { from: "", to: "", label: "This month" },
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

type MonthlyHistoryEntry = {
  monthStr: string;
  label: string;
  revenue: number;
  payouts: number;
  service: number;
  isSelected: boolean;
};

export default function AdminPaymentsAnalyticsPage() {
  const [selectedMonth, setSelectedMonth] = useState(toMonthInputValue());
  const [data, setData] = useState<AdminHealerMonthlyEarningsResponse>(
    EMPTY_MONTHLY_EARNINGS,
  );
  const [prevData, setPrevData] = useState<AdminHealerMonthlyEarningsResponse>(
    EMPTY_MONTHLY_EARNINGS,
  );
  const [history, setHistory] = useState<MonthlyHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(
    monthInputValueToDate(selectedMonth).getFullYear(),
  );

  const monthPickerRef = useRef<HTMLDivElement | null>(null);
  const nextPath = "/admin?workspace=payments-analytics";
  const currentMonth = toMonthInputValue();
  const previousMonthStr = getPreviousMonthInput(selectedMonth);

  function shiftSelectedMonth(delta: number) {
    const monthDate = monthInputValueToDate(selectedMonth);
    monthDate.setMonth(monthDate.getMonth() + delta);
    setSelectedMonth(toMonthInputValue(monthDate));
  }

  useEffect(() => {
    setPickerYear(monthInputValueToDate(selectedMonth).getFullYear());
  }, [selectedMonth]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target as Node)) {
        setMonthPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function loadAnalytics() {
    setLoading(true);
    setError(null);

    try {
      const trailingMonths = getTrailingMonths(selectedMonth, 6);
      const responses = await Promise.all(
        trailingMonths.map((m) =>
          adminFetchJson<MonthlyEarningsFetchResponse>(
            `/api/admin/healer-payouts/monthly?month=${m}`,
            { method: "GET", nextPath },
          ),
        ),
      );

      const currRes = responses[responses.length - 1];
      if ("error" in currRes) {
        throw new Error(currRes.error || "Failed to load monthly analytics.");
      }

      setData(currRes);

      const prevRes = responses[responses.length - 2];
      if (prevRes && !("error" in prevRes)) {
        setPrevData(prevRes);
      } else {
        setPrevData(EMPTY_MONTHLY_EARNINGS);
      }

      const historyEntries: MonthlyHistoryEntry[] = trailingMonths.map((mStr, idx) => {
        const res = responses[idx];
        const isErr = !res || "error" in res;
        return {
          monthStr: mStr,
          label: formatMonthInputLabel(mStr),
          revenue: isErr ? 0 : res.summary.gross_collected_subunits / 100,
          payouts: isErr ? 0 : res.summary.healer_payout_subunits / 100,
          service: isErr ? 0 : res.summary.service_charge_subunits / 100,
          isSelected: mStr === selectedMonth,
        };
      });

      setHistory(historyEntries);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load monthly analytics.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  // Compute Trends
  const revenueTrend = useMemo(
    () =>
      calculateTrend(
        data.summary.gross_collected_subunits,
        prevData.summary.gross_collected_subunits,
      ),
    [data, prevData],
  );

  const payoutTrend = useMemo(
    () =>
      calculateTrend(
        data.summary.healer_payout_subunits,
        prevData.summary.healer_payout_subunits,
      ),
    [data, prevData],
  );

  const platformTrend = useMemo(
    () =>
      calculateTrend(
        data.summary.service_charge_subunits,
        prevData.summary.service_charge_subunits,
      ),
    [data, prevData],
  );

  const healerTrend = useMemo(
    () =>
      calculateTrend(
        data.summary.healer_count,
        prevData.summary.healer_count,
      ),
    [data, prevData],
  );

  const chartData = useMemo(() => {
    const topHealers = data.rows.slice(0, 6);

    return {
      revenueVsPayouts: history.length > 0 ? history : [
        {
          label: formatMonthInputLabel(previousMonthStr),
          revenue: prevData.summary.gross_collected_subunits / 100,
          payouts: prevData.summary.healer_payout_subunits / 100,
        },
        {
          label: formatMonthInputLabel(selectedMonth),
          revenue: data.summary.gross_collected_subunits / 100,
          payouts: data.summary.healer_payout_subunits / 100,
        },
      ],
      monthlyRevenue: history.length > 0 ? history : [
        {
          label: formatMonthInputLabel(previousMonthStr),
          revenue: prevData.summary.gross_collected_subunits / 100,
        },
        {
          label: formatMonthInputLabel(selectedMonth),
          revenue: data.summary.gross_collected_subunits / 100,
        },
      ],
      paymentSplit: [
        {
          name: "Healer Payouts",
          value: data.summary.healer_payout_subunits / 100,
        },
        {
          name: "Platform Fee",
          value: data.summary.service_charge_subunits / 100,
        },
        {
          name: "Pending Receivables",
          value: data.summary.net_receivable_subunits / 100,
        },
      ].filter((entry) => entry.value > 0),
      topHealers: topHealers.map((row) => ({
        name: row.healer_name,
        value: row.gross_collected_subunits / 100,
      })),
    };
  }, [data, prevData, selectedMonth, previousMonthStr, history]);

  return (
    <div className={styles.layout} style={{ gap: "16px" }}>
      {/* Header Bar */}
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
            Payment Analytics
          </h1>
          <p
            className={styles.userWorkspaceBody}
            style={{ fontSize: "0.76rem", margin: "2px 0 0", opacity: 0.7 }}
          >
            Financial trends, revenue allocation, and doctor performance for{" "}
            <strong>{formatMonthInputLabel(selectedMonth)}</strong> compared to{" "}
            <strong>{formatMonthInputLabel(previousMonthStr)}</strong>
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {/* 1. Refresh Button */}
          <button
            type="button"
            className={`${styles.secondaryButton} ${styles.headerRefreshButton} ${
              loading ? styles.headerRefreshButtonBusy : ""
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
            onClick={() => void loadAnalytics()}
            disabled={loading}
            aria-label={loading ? "Refreshing..." : "Refresh analytics"}
            title={loading ? "Refreshing..." : "Refresh analytics"}
          >
            <RefreshCw
              size={13}
              style={{ color: "#c8a4ff" }}
              className={`${styles.headerRefreshIcon} ${
                loading ? styles.headerRefreshIconSpinning : ""
              }`.trim()}
            />
          </button>

          {/* 2. Month Selector Popover */}
          <div
            ref={monthPickerRef}
            style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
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

            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select analytics month"
              style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 1, height: 1 }}
            />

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
                        }}
                      >
                        {mName}
                      </button>
                    );
                  })}
                </div>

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

          {/* 3. Back to Payouts Link */}
          <Link
            href="/admin?workspace=payments"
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
            <ArrowLeft size={13} style={{ color: "#c8a4ff" }} /> Payout Roster
          </Link>
        </div>
      </header>

      {error ? (
        <div className={styles.errorBanner}>
          <p className={styles.noticeTitle}>Analytics Error</p>
          <p className={styles.helperText}>{error}</p>
        </div>
      ) : null}

      {/* Executive Metric Summary Grid */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px",
        }}
      >
        {/* Card 1: Total Revenue */}
        <article
          style={{
            background: "rgba(18, 11, 31, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "12px",
            padding: "14px 16px",
            position: "relative",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.6)" }}>
              Gross Revenue
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "12px",
                background: revenueTrend.positive ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                color: revenueTrend.positive ? "#4ade80" : "#f87171",
                border: revenueTrend.positive ? "1px solid rgba(74, 222, 128, 0.3)" : "1px solid rgba(248, 113, 113, 0.3)",
              }}
            >
              {revenueTrend.positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {revenueTrend.percentage}
            </span>
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#ffffff", margin: "6px 0 4px" }}>
            {formatMoneySubunits(data.summary.gross_collected_subunits)}
          </div>
          <div style={{ fontSize: "0.7rem", color: "rgba(255, 255, 255, 0.5)" }}>
            {data.summary.payment_count} payments • vs {formatMonthInputLabel(previousMonthStr)}
          </div>
        </article>

        {/* Card 2: Healer Share */}
        <article
          style={{
            background: "rgba(18, 11, 31, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "12px",
            padding: "14px 16px",
            position: "relative",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.6)" }}>
              Healer Payout Due
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "12px",
                background: payoutTrend.positive ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                color: payoutTrend.positive ? "#4ade80" : "#f87171",
                border: payoutTrend.positive ? "1px solid rgba(74, 222, 128, 0.3)" : "1px solid rgba(248, 113, 113, 0.3)",
              }}
            >
              {payoutTrend.positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {payoutTrend.percentage}
            </span>
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#4ade80", margin: "6px 0 4px" }}>
            {formatMoneySubunits(data.summary.healer_payout_subunits)}
          </div>
          <div style={{ fontSize: "0.7rem", color: "rgba(255, 255, 255, 0.5)" }}>
            Across {data.summary.healer_count} doctors • vs {formatMonthInputLabel(previousMonthStr)}
          </div>
        </article>

        {/* Card 3: Platform Earnings */}
        <article
          style={{
            background: "rgba(18, 11, 31, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "12px",
            padding: "14px 16px",
            position: "relative",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.6)" }}>
              SheHealy Charges
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "12px",
                background: platformTrend.positive ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                color: platformTrend.positive ? "#4ade80" : "#f87171",
                border: platformTrend.positive ? "1px solid rgba(74, 222, 128, 0.3)" : "1px solid rgba(248, 113, 113, 0.3)",
              }}
            >
              {platformTrend.positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {platformTrend.percentage}
            </span>
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#38bdf8", margin: "6px 0 4px" }}>
            {formatMoneySubunits(data.summary.service_charge_subunits)}
          </div>
          <div style={{ fontSize: "0.7rem", color: "rgba(255, 255, 255, 0.5)" }}>
            Platform service fee • vs {formatMonthInputLabel(previousMonthStr)}
          </div>
        </article>

        {/* Card 4: Active Doctors */}
        <article
          style={{
            background: "rgba(18, 11, 31, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "12px",
            padding: "14px 16px",
            position: "relative",
            backdropFilter: "blur(12px)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "rgba(255, 255, 255, 0.6)" }}>
              Active Doctors
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "0.68rem",
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: "12px",
                background: healerTrend.positive ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                color: healerTrend.positive ? "#4ade80" : "#f87171",
                border: healerTrend.positive ? "1px solid rgba(74, 222, 128, 0.3)" : "1px solid rgba(248, 113, 113, 0.3)",
              }}
            >
              {healerTrend.positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {healerTrend.percentage}
            </span>
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#ae87ef", margin: "6px 0 4px" }}>
            {data.summary.healer_count}
          </div>
          <div style={{ fontSize: "0.7rem", color: "rgba(255, 255, 255, 0.5)" }}>
            Earning doctors roster • vs {formatMonthInputLabel(previousMonthStr)}
          </div>
        </article>
      </section>

      {/* Recharts Analytics Grid */}
      {loading ? (
        <section
          style={{
            background: "rgba(18, 11, 31, 0.72)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "14px",
            padding: "40px",
            textAlign: "center",
          }}
        >
          <AdminInlineLoader label="Calculating analytics..." />
        </section>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
            gap: "16px",
          }}
        >
          {/* Chart 1: Revenue vs Healer Share Area Chart */}
          <section
            style={{
              background: "rgba(18, 11, 31, 0.72)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "14px",
              padding: "18px",
              backdropFilter: "blur(12px)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
              <div>
                <p style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#ae87ef", margin: 0 }}>
                  Financial Comparison
                </p>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#ffffff", margin: "2px 0 0" }}>
                  Gross Revenue vs Healer Share
                </h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "0.72rem" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#c8a4ff" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#c8a4ff" }} /> Revenue
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#4ade80" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ade80" }} /> Doctor Share
                </span>
              </div>
            </div>

            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.revenueVsPayouts}>
                  <defs>
                    <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ae87ef" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#ae87ef" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradPay" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4ade80" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4ade80" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                  <XAxis dataKey="label" stroke="rgba(255, 255, 255, 0.4)" tick={{ fontSize: 11 }} />
                  <YAxis stroke="rgba(255, 255, 255, 0.4)" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    formatter={(value) => formatMoneySubunits(Number(value) * 100)}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Gross Revenue"
                    stroke="#ae87ef"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#gradRev)"
                  />
                  <Area
                    type="monotone"
                    dataKey="payouts"
                    name="Healer Share"
                    stroke="#4ade80"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#gradPay)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 2: Monthly Revenue Bar Chart */}
          <section
            style={{
              background: "rgba(18, 11, 31, 0.72)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "14px",
              padding: "18px",
              backdropFilter: "blur(12px)",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <p style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#38bdf8", margin: 0 }}>
                Revenue Comparison
              </p>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#ffffff", margin: "2px 0 0" }}>
                Monthly Collection Bar
              </h3>
            </div>

            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.monthlyRevenue}>
                  <defs>
                    <linearGradient id="gradBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#0284c7" stopOpacity={0.6} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                  <XAxis dataKey="label" stroke="rgba(255, 255, 255, 0.4)" tick={{ fontSize: 11 }} />
                  <YAxis stroke="rgba(255, 255, 255, 0.4)" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                    formatter={(value) => formatMoneySubunits(Number(value) * 100)}
                  />
                  <Bar dataKey="revenue" name="Revenue" fill="url(#gradBar)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 3: Payout Allocation Donut Chart */}
          <section
            style={{
              background: "rgba(18, 11, 31, 0.72)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "14px",
              padding: "18px",
              backdropFilter: "blur(12px)",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <p style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#f59e0b", margin: 0 }}>
                Capital Allocation
              </p>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#ffffff", margin: "2px 0 0" }}>
                Payout Distribution
              </h3>
            </div>

            <div style={{ width: "100%", height: 240 }}>
              {chartData.paymentSplit.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData.paymentSplit}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                      stroke="rgba(18, 11, 31, 0.98)"
                      strokeWidth={2}
                    >
                      {chartData.paymentSplit.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                      formatter={(value) => formatMoneySubunits(Number(value) * 100)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", opacity: 0.5, fontSize: "0.8rem" }}>
                  No payout distribution data for this month.
                </div>
              )}
            </div>
          </section>

          {/* Chart 4: Top Earning Doctors */}
          <section
            style={{
              background: "rgba(18, 11, 31, 0.72)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "14px",
              padding: "18px",
              backdropFilter: "blur(12px)",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <p style={{ fontSize: "0.68rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#4ade80", margin: 0 }}>
                Leaderboard
              </p>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#ffffff", margin: "2px 0 0" }}>
                Top Earning Doctors
              </h3>
            </div>

            <div style={{ width: "100%", height: 240 }}>
              {chartData.topHealers.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.topHealers} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <defs>
                      <linearGradient id="gradHoriz" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0.6} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                    <XAxis type="number" stroke="rgba(255, 255, 255, 0.4)" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" width={110} stroke="rgba(255, 255, 255, 0.8)" tick={{ fontSize: 11, fontWeight: 600 }} />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
                      formatter={(value) => formatMoneySubunits(Number(value) * 100)}
                    />
                    <Bar dataKey="value" name="Gross Collection" fill="url(#gradHoriz)" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", opacity: 0.5, fontSize: "0.8rem" }}>
                  No healer revenue recorded for this month.
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
