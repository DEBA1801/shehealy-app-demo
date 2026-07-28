"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import AdminInlineLoader from "@/src/features/admin/components/AdminInlineLoader";
import styles from "@/src/features/admin/components/AdminSurface.module.css";
import {
  useDashboardData,
  type PeriodType,
} from "@/src/features/admin/hooks/useDashboardData";
import type {
  AdminDashboardData,
  DashboardChartPoint,
  DashboardRevenuePoint,
} from "@/src/features/admin/lib/dashboard";

const CHART_TOOLTIP_CONTENT_STYLE = {
  background: "rgba(18, 11, 31, 0.96)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: "12px",
  color: "rgba(255, 255, 255, 0.9)",
  boxShadow: "0 18px 42px rgba(0, 0, 0, 0.35)",
};
const CHART_TOOLTIP_LABEL_STYLE = {
  color: "rgba(255, 255, 255, 0.72)",
  fontWeight: 600,
};
const CHART_TOOLTIP_ITEM_STYLE = {
  color: "rgba(255, 255, 255, 0.92)",
};
const CHART_TOOLTIP_WRAPPER_STYLE = {
  outline: "none",
};
const CHART_HOVER_CURSOR_STYLE = {
  stroke: "rgba(200, 164, 255, 0.28)",
  strokeWidth: 1,
};
const CHART_ACTIVE_DOT_STYLE = {
  r: 7,
  fill: "#120b1f",
  strokeWidth: 3,
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getPeriodLabel(period: PeriodType) {
  switch (period) {
    case "today":
      return "Today";
    case "7days":
      return "Last 7 Days";
    case "30days":
      return "Last 30 Days";
    case "90days":
      return "Last 90 Days";
    case "custom":
      return "Custom Range";
    default:
      return "Today";
  }
}

function getPeriodReference(period: PeriodType): string {
  return getPeriodLabel(period).toLowerCase();
}

function getConsultationTrendSubtitle(period: PeriodType): string {
  switch (period) {
    case "today":
      return "Consultation activity grouped into two-hour blocks for today";
    case "7days":
      return "Daily consultation activity across the last 7 days";
    case "30days":
      return "Weekly consultation activity across the last 30 days";
    case "90days":
      return "Monthly consultation activity across the last 90 days";
    case "custom":
      return "Consultation activity for the selected date range";
    default:
      return "Consultation activity for the selected reporting window";
  }
}

function getRevenueTrendSubtitle(period: PeriodType): string {
  switch (period) {
    case "today":
      return "Captured revenue grouped across today's activity window";
    case "7days":
      return "Captured revenue across the last 7 days";
    case "30days":
      return "Captured revenue grouped across the last 30 days";
    case "90days":
      return "Captured revenue grouped across the last 90 days";
    case "custom":
      return "Captured revenue for the selected date range";
    default:
      return "Captured revenue for the selected reporting window";
  }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: value >= 100000 ? "compact" : "standard",
    maximumFractionDigits: value >= 100000 ? 1 : 0,
  }).format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return {
      date: "Date unavailable",
      time: "Time unavailable",
    };
  }

  return {
    date: new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
    }).format(date),
    time: new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date),
  };
}

function formatDateTimeWithYear(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) {
    return "Just now";
  }

  const diffMs = Math.max(Date.now() - timestamp, 0);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) {
    return "Just now";
  }

  if (diffMs < hour) {
    return `${Math.round(diffMs / minute)} min ago`;
  }

  if (diffMs < day) {
    return `${Math.round(diffMs / hour)} hr ago`;
  }

  return `${Math.round(diffMs / day)} day${diffMs >= 2 * day ? "s" : ""} ago`;
}

function getSystemHealthStatusLabel(status: "healthy" | "watch" | "degraded") {
  switch (status) {
    case "healthy":
      return "Healthy";
    case "watch":
      return "Needs attention";
    case "degraded":
      return "Degraded";
    default:
      return "Healthy";
  }
}

type DashboardWorkspaceTabId = "overview" | "analytics" | "revenue" | "system";

type DashboardMetricConfig = {
  icon: "users" | "healer" | "calendar" | "rupee";
  label: string;
  value: number;
  trend: number;
  color: "blue" | "purple" | "teal" | "green";
  format: "number" | "currency";
  description: string;
};

function DashboardMetricSkeletonCard() {
  return (
    <div
      className={`${styles.metricCardEnhanced} ${styles.metricCardSkeleton}`.trim()}
    >
      <div className={styles.metricCardInner}>
        <div
          className={`${styles.metricIconWrapper} ${styles.skeletonShimmer}`.trim()}
        />
        <div className={styles.metricContent}>
          <div
            className={`${styles.metricSkeletonLabel} ${styles.skeletonShimmer}`.trim()}
          />
          <div className={styles.metricValueRow}>
            <div
              className={`${styles.metricSkeletonValue} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.metricSkeletonBadge} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
          <div
            className={`${styles.metricSkeletonSubtext} ${styles.skeletonShimmer}`.trim()}
          />
        </div>
      </div>
    </div>
  );
}

function DashboardStatsSkeletonRow() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className={`${styles.overviewStat} ${styles.statSkeleton}`.trim()}
        >
          <div
            className={`${styles.statSkeletonLabel} ${styles.skeletonShimmer}`.trim()}
          />
          <div
            className={`${styles.statSkeletonValue} ${styles.skeletonShimmer}`.trim()}
          />
        </div>
      ))}
    </>
  );
}

function DashboardChartSkeleton() {
  return (
    <div className={styles.chartSkeleton} aria-hidden="true">
      <div className={styles.chartSkeletonBars}>
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className={`${styles.chartSkeletonBar} ${styles.skeletonShimmer}`.trim()}
            style={{ height: `${40 + ((index % 4) + 1) * 32}px` }}
          />
        ))}
      </div>
      <div className={styles.chartSkeletonAxis}>
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className={`${styles.chartSkeletonLine} ${styles.skeletonShimmer}`.trim()}
          />
        ))}
      </div>
    </div>
  );
}

function ConsultationTrendChart({
  consultationTrend,
}: {
  consultationTrend: DashboardChartPoint[];
}) {
  if (consultationTrend.length === 0) {
    return <div className={styles.loadingText}>No consultation data yet</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart
        data={consultationTrend}
        margin={{ top: 16, right: 8, left: -18, bottom: 4 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgba(148, 163, 184, 0.08)"
          vertical={false}
        />
        <XAxis
          dataKey="label"
          stroke="rgba(255, 255, 255, 0.4)"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
        />
        <YAxis
          allowDecimals={false}
          stroke="rgba(255, 255, 255, 0.4)"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
        />
        <Tooltip
          contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
          cursor={CHART_HOVER_CURSOR_STYLE}
          formatter={(value) => [
            Number(value).toLocaleString("en-IN"),
            "Consultations",
          ]}
        />
        <Line
          type="monotone"
          dataKey="consultations"
          name="Consultations"
          stroke="#c8a4ff"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ ...CHART_ACTIVE_DOT_STYLE, stroke: "#e9d5ff" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function RevenueTrendChart({
  revenueTrend,
}: {
  revenueTrend: DashboardRevenuePoint[];
}) {
  if (revenueTrend.length === 0) {
    return <div className={styles.loadingText}>No revenue data yet</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart
        data={revenueTrend}
        margin={{ top: 16, right: 8, left: -8, bottom: 4 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgba(148, 163, 184, 0.08)"
          vertical={false}
        />
        <XAxis
          dataKey="label"
          stroke="rgba(255, 255, 255, 0.4)"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
        />
        <YAxis
          stroke="rgba(255, 255, 255, 0.4)"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
          tickFormatter={(value) => formatCurrency(Number(value))}
        />
        <Tooltip
          contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
          cursor={CHART_HOVER_CURSOR_STYLE}
          formatter={(value, name) => [
            name === "Revenue"
              ? formatCurrency(Number(value))
              : Number(value).toLocaleString("en-IN"),
            name,
          ]}
        />
        <Line
          type="monotone"
          dataKey="revenue"
          name="Revenue"
          stroke="#60a5fa"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ ...CHART_ACTIVE_DOT_STYLE, stroke: "#93c5fd" }}
        />
        <Line
          type="monotone"
          dataKey="payments"
          name="Paid Bookings"
          stroke="#4ade80"
          strokeWidth={2}
          dot={false}
          activeDot={{ ...CHART_ACTIVE_DOT_STYLE, stroke: "#86efac" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function RevenueBreakdownChart({
  data,
}: {
  data: Array<{ label: string; revenue: number }>;
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -8, bottom: 4 }}>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgba(148, 163, 184, 0.18)"
        />
        <XAxis
          dataKey="label"
          stroke="rgba(255, 255, 255, 0.52)"
          tickLine={false}
          axisLine={{ stroke: "rgba(255, 255, 255, 0.1)" }}
          tick={{ fontSize: 12 }}
        />
        <YAxis
          stroke="rgba(255, 255, 255, 0.52)"
          tickLine={false}
          axisLine={{ stroke: "rgba(255, 255, 255, 0.1)" }}
          tick={{ fontSize: 12 }}
          tickFormatter={(value) => formatCurrency(Number(value))}
        />
        <Tooltip
          contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
          labelStyle={CHART_TOOLTIP_LABEL_STYLE}
          itemStyle={CHART_TOOLTIP_ITEM_STYLE}
          wrapperStyle={CHART_TOOLTIP_WRAPPER_STYLE}
          cursor={CHART_HOVER_CURSOR_STYLE}
          formatter={(value) => [formatCurrency(Number(value)), "Revenue"]}
        />
        <Bar
          dataKey="revenue"
          name="Revenue"
          fill="#60a5fa"
          radius={[8, 8, 0, 0]}
          activeBar={{ fill: "#93c5fd" }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function DashboardAppointmentSkeletonList() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <article
          key={index}
          className={`${styles.overviewAppointmentCard} ${styles.cardSkeleton}`.trim()}
        >
          <div className={styles.overviewAppointmentHeader}>
            <div
              className={`${styles.cellAvatar} ${styles.skeletonShimmer}`.trim()}
            />
            <div className={styles.overviewAppointmentIdentity}>
              <div
                className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()}
              />
              <div
                className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()}
              />
            </div>
            <div
              className={`${styles.badgeSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
          <div
            className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
          />
        </article>
      ))}
    </>
  );
}

function DashboardHealersSkeletonList() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className={`${styles.performanceItem} ${styles.cardSkeleton}`.trim()}
        >
          <div
            className={`${styles.performanceAvatar} ${styles.skeletonShimmer}`.trim()}
          />
          <div className={styles.performanceInfo}>
            <div
              className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
          <div className={styles.performanceStats}>
            <div className={styles.performanceStat}>
              <div
                className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()}
              />
              <div
                className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
              />
            </div>
            <div className={styles.performanceStat}>
              <div
                className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()}
              />
              <div
                className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
              />
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

function DashboardStatusSkeletonGrid() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className={`${styles.statusItem} ${styles.cardSkeleton}`.trim()}
        >
          <div className={styles.statusItemContent}>
            <div
              className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
        </div>
      ))}
    </>
  );
}

function DashboardActivitySkeletonList() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={styles.timelineItem}>
          <div
            className={`${styles.timelineDot} ${styles.skeletonShimmer}`.trim()}
          />
          <div className={styles.timelineContent}>
            <div
              className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()}
            />
            <div
              className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
            />
          </div>
        </div>
      ))}
    </>
  );
}

type AdminDashboardEnhancedProps = {
  initialDashboardData?: AdminDashboardData | null;
};

export default function AdminDashboardEnhanced({
  initialDashboardData = null,
}: AdminDashboardEnhancedProps) {
  const [period, setPeriod] = useState<PeriodType>("today");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [tempStart, setTempStart] = useState<string>("");
  const [tempEnd, setTempEnd] = useState<string>("");
  const [dateError, setDateError] = useState<string | null>(null);

  const customRange = useMemo(() => {
    if (period === "custom" && customStart && customEnd) {
      // Set hours to start/end of day to avoid time shift issues
      const start = new Date(customStart);
      start.setHours(0, 0, 0, 0);
      const end = new Date(customEnd);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    return undefined;
  }, [period, customStart, customEnd]);

  const handlePeriodChange = (nextPeriod: PeriodType) => {
    setPeriod(nextPeriod);
    setDateError(null);
    if (nextPeriod !== "custom") {
      setCustomStart("");
      setCustomEnd("");
      setTempStart("");
      setTempEnd("");
    }
  };

  const handleApplyCustomRange = () => {
    if (!tempStart || !tempEnd) {
      setDateError("Please select both start and end dates.");
      return;
    }
    const start = new Date(tempStart);
    const end = new Date(tempEnd);
    if (start > end) {
      setDateError("Start date cannot be after end date.");
      return;
    }
    setDateError(null);
    setCustomStart(tempStart);
    setCustomEnd(tempEnd);
  };

  const [activeTab, setActiveTab] =
    useState<DashboardWorkspaceTabId>("overview");
  const {
    metrics,
    appointments,
    topHealers,
    activityLog,
    statusItems,
    consultationTrend,
    revenueTrend,
    systemHealth,
    generatedAt,
    loading,
    refreshing,
    error,
    systemHealthRefreshing,
    systemHealthError,
    refreshSystemHealth,
  } = useDashboardData(period, customRange, initialDashboardData);
  const periodReference = getPeriodReference(period);
  const hasDashboardData =
    metrics !== null ||
    appointments.length > 0 ||
    topHealers.length > 0 ||
    activityLog.length > 0 ||
    statusItems.length > 0 ||
    consultationTrend.length > 0 ||
    revenueTrend.length > 0;
  const showDashboardSkeleton = loading && !hasDashboardData;
  const appointmentsPreview = appointments.slice(0, 4);
  const peakConsultationPoint =
    consultationTrend.reduce<(typeof consultationTrend)[number] | null>(
      (peak, point) => {
        if (!peak || point.consultations > peak.consultations) {
          return point;
        }

        return peak;
      },
      null,
    ) ?? null;
  const metricItems = useMemo<DashboardMetricConfig[]>(
    () => [
      {
        icon: "users",
        label: "Total Healies",
        value: metrics?.totalHealies ?? 0,
        trend: metrics?.totalHealiesChange ?? 0,
        color: "blue",
        format: "number",
        description: "",
      },
      {
        icon: "healer",
        label: "Active Healers",
        value: metrics?.activeHealers ?? 0,
        trend: metrics?.activeHealersChange ?? 0,
        color: "purple",
        format: "number",
        description: "",
      },
      {
        icon: "calendar",
        label: "Consultations",
        value: metrics?.totalConsultations ?? 0,
        trend: metrics?.totalConsultationsChange ?? 0,
        color: "teal",
        format: "number",
        description: "",
      },
      {
        icon: "rupee",
        label: "Revenue",
        value: metrics?.revenue ?? 0,
        trend: metrics?.revenueChange ?? 0,
        color: "green",
        format: "currency",
        description: "",
      },
    ],
    [metrics],
  );
  const paymentCaptureItem =
    statusItems.find((item) => item.label === "Payment capture") ?? null;
  const revenuePerConsultation =
    (metrics?.totalConsultations ?? 0) > 0
      ? (metrics?.revenue ?? 0) / (metrics?.totalConsultations ?? 1)
      : 0;
  const revenueBreakdownData = useMemo(
    () => [
      {
        label: "Captured",
        revenue: metrics?.revenue ?? 0,
      },
      {
        label: "Avg / consult",
        revenue: revenuePerConsultation,
      },
    ],
    [metrics?.revenue, revenuePerConsultation],
  );

  if (showDashboardSkeleton) {
    return <AdminInlineLoader fullPage label="Loading dashboard" />;
  }

  const handleExport = () => {
    const data = {
      period: getPeriodLabel(period),
      generatedAt,
      metrics,
      appointments,
      topHealers,
      activityLog,
      statusItems,
      consultationTrend,
      revenueTrend,
      systemHealth,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `admin-dashboard-${period}-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error && !hasDashboardData) {
    return (
      <div className={styles.dashboardContent}>
        <div className={styles.errorCard}>
          <p>Error loading dashboard: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.dashboardContent} role="main">
      <div className={styles.dashboardHeaderSection}>
        <div className={styles.headerLeft}>
          <p className={styles.dashboardEyebrow}>Welcome back</p>
          <h2 className={styles.dashboardMainTitle}>Dashboard Overview</h2>
          <p className={styles.headerSubtitle}>
            Live operational metrics for {getPeriodLabel(period).toLowerCase()}
            {generatedAt
              ? ` · refreshed ${formatRelativeTime(generatedAt)}`
              : ""}
          </p>
        </div>
        <div className={styles.headerRight}>
          <div className={styles.headerControls}>
            <div className={styles.segmentedControl} role="group" aria-label="Reporting period filter">
              <button
                type="button"
                className={`${styles.segmentedPill} ${period === "today" ? styles.segmentedPillActive : ""}`}
                onClick={() => handlePeriodChange("today")}
              >
                Today
              </button>
              <button
                type="button"
                className={`${styles.segmentedPill} ${period === "7days" ? styles.segmentedPillActive : ""}`}
                onClick={() => handlePeriodChange("7days")}
              >
                7D
              </button>
              <button
                type="button"
                className={`${styles.segmentedPill} ${period === "30days" ? styles.segmentedPillActive : ""}`}
                onClick={() => handlePeriodChange("30days")}
              >
                30D
              </button>
              <button
                type="button"
                className={`${styles.segmentedPill} ${period === "90days" ? styles.segmentedPillActive : ""}`}
                onClick={() => handlePeriodChange("90days")}
              >
                90D
              </button>
              <button
                type="button"
                className={`${styles.segmentedPill} ${period === "custom" ? styles.segmentedPillActive : ""}`}
                onClick={() => handlePeriodChange("custom")}
              >
                Custom
              </button>
            </div>
            {period === "custom" && (
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="date"
                  value={tempStart}
                  onChange={(e) => {
                    setTempStart(e.target.value);
                    setDateError(null);
                  }}
                  className={styles.periodSelector}
                  aria-label="Start date"
                  style={{ width: "135px", padding: "0 10px", minHeight: "36px" }}
                />
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>to</span>
                <input
                  type="date"
                  value={tempEnd}
                  onChange={(e) => {
                    setTempEnd(e.target.value);
                    setDateError(null);
                  }}
                  className={styles.periodSelector}
                  aria-label="End date"
                  style={{ width: "135px", padding: "0 10px", minHeight: "36px" }}
                />
                <button
                  type="button"
                  onClick={handleApplyCustomRange}
                  className={styles.exportButton}
                  style={{ background: "rgba(174, 135, 239, 0.2)", color: "#ffffff", borderColor: "rgba(174, 135, 239, 0.4)" }}
                >
                  Apply
                </button>
                {dateError && (
                  <span style={{ color: "#ff6b6b", fontSize: "0.78rem", fontWeight: 600, marginLeft: "4px" }} role="alert">
                    {dateError}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={handleExport}
              className={styles.exportButton}
              disabled={showDashboardSkeleton}
              title="Export dashboard data"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export
            </button>
          </div>
        </div>
      </div>

      {refreshing && !showDashboardSkeleton ? (
        <div className={styles.dashboardRefreshRow} aria-live="polite">
          <span className={styles.dashboardRefreshPill}>
            <span className={styles.dashboardRefreshDot} aria-hidden="true" />
            Refreshing dashboard
          </span>
        </div>
      ) : null}

      {error && hasDashboardData ? (
        <div className={styles.errorCard}>
          <p>
            Could not refresh the latest admin data. Showing the most recent
            snapshot instead.
          </p>
        </div>
      ) : null}

      <div className={styles.metricsSection}>
        <div className={styles.metricsGrid}>
          {showDashboardSkeleton
            ? Array.from({ length: 4 }, (_, index) => (
                <DashboardMetricSkeletonCard key={index} />
              ))
            : metricItems.map((metric) => {
                let href = "/admin";
                if (metric.label === "Total Healies") {
                  href = "/admin?workspace=healies";
                } else if (metric.label === "Active Healers") {
                  href = "/admin?workspace=healers";
                } else if (metric.label === "Consultations") {
                  href = "/admin?workspace=appointments";
                } else if (metric.label === "Revenue") {
                  href = "/admin?workspace=payments";
                }

                return (
                  <Link
                    key={metric.label}
                    href={href}
                    className={`${styles.metricCardEnhanced} ${styles[`metric-${metric.color}`]}`}
                    style={{ textDecoration: "none", cursor: "pointer" }}
                  >
                    <div className={styles.metricCardInner}>
                      <div className={styles.metricIconWrapper}>
                        <svg
                          className={styles.metricCardIcon}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          {metric.icon === "users" ? (
                            <>
                              <circle cx="12" cy="8" r="4" strokeWidth="2" />
                              <path
                                d="M 4 20 Q 4 16 12 16 Q 20 16 20 20"
                                strokeWidth="2"
                              />
                            </>
                          ) : null}
                          {metric.icon === "healer" ? (
                            <>
                              <circle cx="12" cy="7.5" r="3.25" strokeWidth="2" />
                              <path
                                d="M 6 20 Q 6 14.5 12 14.5 Q 18 14.5 18 20"
                                strokeWidth="2"
                              />
                              <path
                                d="M 18.5 6.5 V 11.5"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 16 9 H 21"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                              />
                            </>
                          ) : null}
                          {metric.icon === "calendar" ? (
                            <>
                              <rect
                                x="3"
                                y="4"
                                width="18"
                                height="16"
                                rx="2"
                                strokeWidth="2"
                              />
                              <path d="M 3 10 L 21 10" strokeWidth="2" />
                              <path d="M 7 14 L 7 18" strokeWidth="2" />
                              <path d="M 12 14 L 12 18" strokeWidth="2" />
                              <path d="M 17 14 L 17 18" strokeWidth="2" />
                            </>
                          ) : null}
                          {metric.icon === "rupee" ? (
                            <>
                              <path
                                d="M 7 6 H 17"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 7 10 H 16"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 9 6 C 13.5 6 15 7.5 15 10 C 15 12.5 13 14 10.5 14 H 9"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 9 14 L 16.5 20"
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </>
                          ) : null}
                        </svg>
                      </div>
                      <div className={styles.metricContent}>
                        <p className={styles.metricLabel}>{metric.label}</p>
                        <div className={styles.metricValueRow}>
                          <span className={styles.metricValueLarge}>
                            {metric.format === "currency"
                              ? formatCurrency(metric.value)
                              : metric.value.toLocaleString("en-IN")}
                          </span>
                          <span
                            className={`${styles.metricTrendBadge} ${
                              metric.trend >= 0 ? "" : styles.trendDown
                            }`}
                          >
                            {metric.trend >= 0 ? "+" : ""}
                            {metric.trend.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>

      <section
        className={styles.workspaceSection}
        aria-label="Admin dashboard views"
      >
        <div
          className={styles.workspaceTabs}
          role="tablist"
          aria-label="Dashboard sections"
        >
          {[
            { id: "overview" as const, label: "Overview" },
            { id: "analytics" as const, label: "Analytics" },
            { id: "revenue" as const, label: "Revenue" },
            { id: "system" as const, label: "System Health" },
          ].map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`dashboard-tabpanel-${tab.id}`}
                id={`dashboard-tab-${tab.id}`}
                className={`${styles.workspaceTab} ${isActive ? styles.workspaceTabActive : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className={styles.workspaceTabLabel}>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          id={`dashboard-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`dashboard-tab-${activeTab}`}
          className={styles.workspacePanel}
        >
          {activeTab === "overview" ? (
            <>
              <div className={styles.overviewGrid}>
                <section
                  className={`${styles.card} ${styles.workspaceFeatureCard}`}
                >
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Consultation volume</h4>
                      <p className={styles.cardSubtitle}>
                        {getConsultationTrendSubtitle(period)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.overviewStatsRow}>
                    {showDashboardSkeleton ? (
                      <DashboardStatsSkeletonRow />
                    ) : (
                      <>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Consultations
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {(metrics?.totalConsultations ?? 0).toLocaleString(
                              "en-IN",
                            )}
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Peak period
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {peakConsultationPoint
                              ? `${peakConsultationPoint.label} · ${peakConsultationPoint.consultations}`
                              : "Waiting for data"}
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Reporting window
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {getPeriodLabel(period)}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>

                  <div className={styles.chartCanvas}>
                    {showDashboardSkeleton ? (
                      <DashboardChartSkeleton />
                    ) : (
                      <ConsultationTrendChart
                        consultationTrend={consultationTrend}
                      />
                    )}
                  </div>
                </section>

                <aside className={`${styles.card} ${styles.workspaceSideCard}`}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Recent appointments</h4>
                      <p className={styles.cardSubtitle}>
                        {showDashboardSkeleton
                          ? "Loading the next set of booked sessions"
                          : appointments.length > 0
                            ? `${appointments.length} appointments scheduled next`
                            : "No appointments are scheduled right now"}
                      </p>
                    </div>
                  </div>

                  <div className={styles.overviewAppointmentsList}>
                    {showDashboardSkeleton ? (
                      <DashboardAppointmentSkeletonList />
                    ) : appointmentsPreview.length > 0 ? (
                      appointmentsPreview.map((appointment) => {
                        const timing = formatDateTime(appointment.startsAt);

                        return (
                          <article
                            key={appointment.id}
                            className={styles.overviewAppointmentCard}
                          >
                            <div className={styles.overviewAppointmentHeader}>
                              <div className={styles.cellAvatar}>
                                {getInitials(appointment.healieName)}
                              </div>
                              <div
                                className={styles.overviewAppointmentIdentity}
                              >
                                <p className={styles.overviewAppointmentName}>
                                  {appointment.healieName}
                                </p>
                                <p
                                  className={styles.overviewAppointmentSubline}
                                >
                                  With {appointment.healerName}
                                </p>
                              </div>
                              <span
                                className={`${styles.statusBadge} ${
                                  styles[`status-${appointment.status}`] ?? ""
                                }`}
                              >
                                {appointment.status.replace(/_/g, " ")}
                              </span>
                            </div>
                            <p className={styles.overviewAppointmentMeta}>
                              {timing.date} · {timing.time}
                            </p>
                          </article>
                        );
                      })
                    ) : (
                      <div className={styles.loadingText}>
                        No appointments scheduled
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            </>
          ) : activeTab === "analytics" ? (
            <>
              <div className={styles.analyticsGrid}>
                <section
                  className={`${styles.card} ${styles.analyticsWideCard}`}
                >
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Consultation trend</h4>
                      <p className={styles.cardSubtitle}>
                        {getConsultationTrendSubtitle(period)}
                      </p>
                    </div>
                  </div>
                  <div className={styles.chartCanvas}>
                    {showDashboardSkeleton ? (
                      <DashboardChartSkeleton />
                    ) : (
                      <ConsultationTrendChart
                        consultationTrend={consultationTrend}
                      />
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Top healers</h4>
                      <p className={styles.cardSubtitle}>
                        Ranked by consultations in the selected period
                      </p>
                    </div>
                  </div>
                  <div className={styles.performanceList}>
                    {showDashboardSkeleton ? (
                      <DashboardHealersSkeletonList />
                    ) : topHealers.length > 0 ? (
                      topHealers.map((healer) => (
                        <div key={healer.id} className={styles.performanceItem}>
                          <div className={styles.performanceAvatar}>
                            {getInitials(healer.name)}
                          </div>
                          <div className={styles.performanceInfo}>
                            <p className={styles.performanceName}>
                              {healer.name}
                            </p>
                            <p className={styles.performanceSpecialty}>
                              {healer.specialty}
                            </p>
                          </div>
                          <div className={styles.performanceStats}>
                            <div className={styles.performanceStat}>
                              <span className={styles.performanceNumber}>
                                {healer.consultations}
                              </span>
                              <span className={styles.performanceLabel}>
                                consultations
                              </span>
                            </div>
                            <div className={styles.performanceStat}>
                              {healer.rating === null ? (
                                <span className={styles.ratingText}>
                                  No ratings yet
                                </span>
                              ) : (
                                <>
                                  <div className={styles.ratingStars}>
                                    {Array.from({ length: 5 }, (_, index) => (
                                      <svg
                                        key={index}
                                        className={`${styles.starIcon} ${
                                          index < Math.round(healer.rating ?? 0)
                                            ? styles.starFilled
                                            : ""
                                        }`}
                                        viewBox="0 0 24 24"
                                      >
                                        <path d="M 12 2 L 15 8 L 22 9 L 17 14 L 18 21 L 12 18 L 6 21 L 7 14 L 2 9 L 9 8 L 12 2" />
                                      </svg>
                                    ))}
                                  </div>
                                  <span className={styles.ratingText}>
                                    {healer.rating.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className={styles.loadingText}>
                        No healers found for this period
                      </div>
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Recent activity</h4>
                      <p className={styles.cardSubtitle}>
                        What changed most recently across the platform
                      </p>
                    </div>
                  </div>
                  <div className={styles.activityTimelineList}>
                    {showDashboardSkeleton ? (
                      <DashboardActivitySkeletonList />
                    ) : activityLog.length > 0 ? (
                      activityLog.map((activity) => (
                        <div key={activity.id} className={styles.timelineItem}>
                          <div
                            className={`${styles.timelineDot} ${styles[`timeline-${activity.type}`]}`}
                          />
                          <div className={styles.timelineContent}>
                            <p className={styles.timelineTitle}>
                              {activity.title}
                            </p>
                            <p className={styles.timelineTime}>
                              {formatRelativeTime(activity.timestamp)}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className={styles.loadingText}>
                        No recent admin activity yet
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </>
          ) : activeTab === "revenue" ? (
            <>
              <div className={styles.analyticsGrid}>
                <section
                  className={`${styles.card} ${styles.analyticsWideCard}`}
                >
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Revenue trend</h4>
                      <p className={styles.cardSubtitle}>
                        {getRevenueTrendSubtitle(period)}
                      </p>
                    </div>
                  </div>

                  <div className={styles.overviewStatsRow}>
                    {showDashboardSkeleton ? (
                      <DashboardStatsSkeletonRow />
                    ) : (
                      <>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Platform revenue
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {formatCurrency(metrics?.revenue ?? 0)}
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Revenue change
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {(metrics?.revenueChange ?? 0) >= 0 ? "+" : ""}
                            {(metrics?.revenueChange ?? 0).toFixed(1)}%
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>
                            Payment capture
                          </span>
                          <strong className={styles.overviewStatValue}>
                            {paymentCaptureItem?.value ?? "No data"}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>

                  <div className={styles.chartCanvas}>
                    {showDashboardSkeleton ? (
                      <DashboardChartSkeleton />
                    ) : (
                      <RevenueTrendChart revenueTrend={revenueTrend} />
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Revenue breakdown</h4>
                      <p className={styles.cardSubtitle}>
                        Captured revenue compared with average revenue per
                        consultation
                      </p>
                    </div>
                  </div>
                  <div className={styles.chartCanvas}>
                    {showDashboardSkeleton ? (
                      <DashboardChartSkeleton />
                    ) : (
                      <RevenueBreakdownChart data={revenueBreakdownData} />
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Revenue signals</h4>
                      <p className={styles.cardSubtitle}>
                        Operational context for the selected period
                      </p>
                    </div>
                  </div>
                  <div className={styles.statusGrid}>
                    <div className={styles.statusItem}>
                      <div className={styles.statusItemContent}>
                        <p className={styles.statusItemLabel}>
                          Average per consultation
                        </p>
                        <strong className={styles.statusItemValue}>
                          {formatCurrency(revenuePerConsultation)}
                        </strong>
                        <span className={styles.cardSubtitle}>
                          Based on captured revenue and consultation count
                        </span>
                      </div>
                    </div>
                    <div className={styles.statusItem}>
                      <div className={styles.statusItemContent}>
                        <p className={styles.statusItemLabel}>
                          Reporting window
                        </p>
                        <strong className={styles.statusItemValue}>
                          {getPeriodLabel(period)}
                        </strong>
                        <span className={styles.cardSubtitle}>
                          Same dashboard filter used across revenue charts
                        </span>
                      </div>
                    </div>
                    <div className={styles.statusItem}>
                      <div className={styles.statusItemContent}>
                        <p className={styles.statusItemLabel}>Capture detail</p>
                        <strong className={styles.statusItemValue}>
                          {paymentCaptureItem?.detail ?? "No payments yet"}
                        </strong>
                        <span className={styles.cardSubtitle}>
                          Captured payment status from appointment payments
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "16px" }}>
                <button
                  type="button"
                  onClick={() => {
                    void refreshSystemHealth();
                  }}
                  className={styles.refreshButton}
                  disabled={systemHealthRefreshing}
                  title="Refresh system health"
                  aria-label="Refresh system health"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={
                      systemHealthRefreshing ? styles.refreshIconSpinning : ""
                    }
                  >
                    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
                    <polyline points="20 4 20 10 14 10" />
                  </svg>
                </button>
              </div>

              {systemHealthError ? (
                <div className={styles.errorCard}>
                  <p>{systemHealthError}</p>
                </div>
              ) : null}

              <div className={styles.analyticsGrid}>
                <section
                  className={`${styles.card} ${styles.analyticsWideCard}`}
                >
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>System health</h4>
                      <p className={styles.cardSubtitle}>
                        Lightweight monitoring across the core app journeys
                      </p>
                    </div>
                    {!showDashboardSkeleton ? (
                      <span
                        className={`${styles.healthBadge} ${
                          styles[`health-${systemHealth.overallStatus}`] ?? ""
                        }`}
                      >
                        {getSystemHealthStatusLabel(systemHealth.overallStatus)}
                      </span>
                    ) : null}
                  </div>
                  {showDashboardSkeleton ? (
                    <div className={styles.statusGrid}>
                      <DashboardStatusSkeletonGrid />
                    </div>
                  ) : (
                    <div className={styles.systemHealthLayout}>
                      <div className={styles.systemHealthOverview}>
                        <div>
                          <p className={styles.systemHealthHeadline}>
                            {systemHealth.incidents[0]?.title ??
                              "No current technical issues detected."}
                          </p>
                          <p className={styles.cardSubtitle}>
                            {systemHealth.lastUpdated
                              ? `Last monitored update ${formatRelativeTime(systemHealth.lastUpdated)}`
                              : "Monitoring is collecting fresh health data."}
                          </p>
                        </div>
                        <div className={styles.systemHealthChecks}>
                          {systemHealth.checks.map((check) => (
                            <article
                              key={check.key}
                              className={styles.systemHealthCheck}
                            >
                              <div className={styles.systemHealthCheckHeader}>
                                <div>
                                  <p className={styles.systemHealthCheckLabel}>
                                    {check.label}
                                  </p>
                                  <p
                                    className={styles.systemHealthCheckSummary}
                                  >
                                    {check.summary}
                                  </p>
                                </div>
                                <span
                                  className={`${styles.healthBadge} ${
                                    styles[`health-${check.status}`] ?? ""
                                  }`}
                                >
                                  {getSystemHealthStatusLabel(check.status)}
                                </span>
                              </div>
                              <p className={styles.systemHealthCheckDetail}>
                                {check.detail}
                              </p>
                            </article>
                          ))}
                        </div>
                      </div>

                      <div className={styles.systemHealthSplit}>
                        <div className={styles.systemHealthPanel}>
                          <div className={styles.systemHealthPanelHeader}>
                            <h5 className={styles.systemHealthPanelTitle}>
                              Current issues
                            </h5>
                            <div className={styles.systemHealthPanelActions}>
                              <span className={styles.systemHealthPanelMeta}>
                                {systemHealth.recentIssues.length === 0
                                  ? "All clear"
                                  : `${systemHealth.recentIssues.length} latest`}
                              </span>
                              <Link
                                href="/admin/system-health/issues"
                                className={styles.secondaryButton}
                              >
                                View all data
                              </Link>
                            </div>
                          </div>
                          <div className={styles.systemHealthIncidentList}>
                            {systemHealth.recentIssues.length > 0 ? (
                              systemHealth.recentIssues.map((issue) => (
                                <div
                                  key={issue.id}
                                  className={styles.systemHealthIncident}
                                >
                                  <div
                                    className={`${styles.systemHealthIncidentDot} ${
                                      styles[`health-${issue.status}`] ?? ""
                                    }`}
                                  />
                                  <div>
                                    <p
                                      className={
                                        styles.systemHealthIncidentTitle
                                      }
                                    >
                                      {issue.title}
                                    </p>
                                    <p
                                      className={
                                        styles.systemHealthIncidentDetail
                                      }
                                    >
                                      {issue.detail}
                                    </p>
                                    <p
                                      className={
                                        styles.systemHealthIncidentMeta
                                      }
                                    >
                                      {formatDateTimeWithYear(issue.occurredAt)}
                                    </p>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <p className={styles.systemHealthEmpty}>
                                No current technical issues detected.
                              </p>
                            )}
                          </div>
                        </div>

                        <div className={styles.systemHealthPanel}>
                          <div className={styles.systemHealthPanelHeader}>
                            <h5 className={styles.systemHealthPanelTitle}>
                              7-day trend
                            </h5>
                            <span className={styles.systemHealthPanelMeta}>
                              Server health status
                            </span>
                          </div>
                          <div className={styles.systemHealthTrendGrid}>
                            {systemHealth.trend.map((point) => (
                              <div
                                key={point.label}
                                className={styles.systemHealthTrendItem}
                              >
                                <span
                                  className={`${styles.systemHealthTrendDot} ${
                                    styles[`health-${point.status}`] ?? ""
                                  }`}
                                  title={`${point.issueCount} issues across ${point.requestCount} monitored requests`}
                                  aria-label={`${point.label}: ${getSystemHealthStatusLabel(point.status)}`}
                                />
                                <p className={styles.systemHealthTrendLabel}>
                                  {point.label}
                                </p>
                                <p className={styles.systemHealthTrendMeta}>
                                  {point.requestCount.toLocaleString("en-IN")}{" "}
                                  req
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
