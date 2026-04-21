'use client';

import { useMemo, useState } from 'react';

import styles from '@/src/features/admin/components/AdminSurface.module.css';
import { useDashboardData, type PeriodType } from '@/src/features/admin/hooks/useDashboardData';

function getInitials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getPeriodLabel(period: PeriodType) {
  switch (period) {
    case 'today':
      return 'Today';
    case '7days':
      return 'Last 7 Days';
    case '30days':
      return 'Last 30 Days';
    case '90days':
      return 'Last 90 Days';
    case 'custom':
      return 'Custom Range';
    default:
      return 'Today';
  }
}

function getPeriodReference(period: PeriodType): string {
  return getPeriodLabel(period).toLowerCase();
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: value >= 100000 ? 'compact' : 'standard',
    maximumFractionDigits: value >= 100000 ? 1 : 0,
  }).format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return {
      date: 'Date unavailable',
      time: 'Time unavailable',
    };
  }

  return {
    date: new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      day: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date),
  };
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) {
    return 'Just now';
  }

  const diffMs = Math.max(Date.now() - timestamp, 0);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) {
    return 'Just now';
  }

  if (diffMs < hour) {
    return `${Math.round(diffMs / minute)} min ago`;
  }

  if (diffMs < day) {
    return `${Math.round(diffMs / hour)} hr ago`;
  }

  return `${Math.round(diffMs / day)} day${diffMs >= 2 * day ? 's' : ''} ago`;
}

type DashboardWorkspaceTabId = 'overview' | 'analytics';

type DashboardMetricConfig = {
  icon: 'users' | 'doctor' | 'calendar' | 'rupee';
  label: string;
  value: number;
  trend: number;
  color: 'blue' | 'purple' | 'teal' | 'green';
  format: 'number' | 'currency';
  description: string;
};

function DashboardMetricSkeletonCard() {
  return (
    <div className={`${styles.metricCardEnhanced} ${styles.metricCardSkeleton}`.trim()}>
      <div className={styles.metricCardInner}>
        <div className={`${styles.metricIconWrapper} ${styles.skeletonShimmer}`.trim()} />
        <div className={styles.metricContent}>
          <div className={`${styles.metricSkeletonLabel} ${styles.skeletonShimmer}`.trim()} />
          <div className={styles.metricValueRow}>
            <div className={`${styles.metricSkeletonValue} ${styles.skeletonShimmer}`.trim()} />
            <div className={`${styles.metricSkeletonBadge} ${styles.skeletonShimmer}`.trim()} />
          </div>
          <div className={`${styles.metricSkeletonSubtext} ${styles.skeletonShimmer}`.trim()} />
        </div>
      </div>
    </div>
  );
}

function DashboardStatsSkeletonRow() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className={`${styles.overviewStat} ${styles.statSkeleton}`.trim()}>
          <div className={`${styles.statSkeletonLabel} ${styles.skeletonShimmer}`.trim()} />
          <div className={`${styles.statSkeletonValue} ${styles.skeletonShimmer}`.trim()} />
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
          <div key={index} className={`${styles.chartSkeletonLine} ${styles.skeletonShimmer}`.trim()} />
        ))}
      </div>
    </div>
  );
}

function DashboardAppointmentSkeletonList() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <article key={index} className={`${styles.overviewAppointmentCard} ${styles.cardSkeleton}`.trim()}>
          <div className={styles.overviewAppointmentHeader}>
            <div className={`${styles.cellAvatar} ${styles.skeletonShimmer}`.trim()} />
            <div className={styles.overviewAppointmentIdentity}>
              <div className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()} />
              <div className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()} />
            </div>
            <div className={`${styles.badgeSkeleton} ${styles.skeletonShimmer}`.trim()} />
          </div>
          <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
        </article>
      ))}
    </>
  );
}

function DashboardDoctorsSkeletonList() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={`${styles.performanceItem} ${styles.cardSkeleton}`.trim()}>
          <div className={`${styles.performanceAvatar} ${styles.skeletonShimmer}`.trim()} />
          <div className={styles.performanceInfo}>
            <div className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()} />
            <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
          </div>
          <div className={styles.performanceStats}>
            <div className={styles.performanceStat}>
              <div className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()} />
              <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
            </div>
            <div className={styles.performanceStat}>
              <div className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()} />
              <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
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
        <div key={index} className={`${styles.statusItem} ${styles.cardSkeleton}`.trim()}>
          <div className={styles.statusItemContent}>
            <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
            <div className={`${styles.numberSkeleton} ${styles.skeletonShimmer}`.trim()} />
            <div className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()} />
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
          <div className={`${styles.timelineDot} ${styles.skeletonShimmer}`.trim()} />
          <div className={styles.timelineContent}>
            <div className={`${styles.lineSkeletonWide} ${styles.skeletonShimmer}`.trim()} />
            <div className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()} />
          </div>
        </div>
      ))}
    </>
  );
}

export default function AdminDashboardEnhanced() {
  const [period, setPeriod] = useState<PeriodType>('today');
  const [activeTab, setActiveTab] = useState<DashboardWorkspaceTabId>('overview');
  const {
    metrics,
    appointments,
    topDoctors,
    activityLog,
    statusItems,
    consultationTrend,
    generatedAt,
    loading,
    refreshing,
    error,
  } = useDashboardData(period);
  const periodReference = getPeriodReference(period);
  const hasDashboardData =
    metrics !== null ||
    appointments.length > 0 ||
    topDoctors.length > 0 ||
    activityLog.length > 0 ||
    statusItems.length > 0 ||
    consultationTrend.length > 0;
  const showDashboardSkeleton =
    loading &&
    !hasDashboardData;

  const maxConsultations = Math.max(
    1,
    ...consultationTrend.map((point) => point.consultations)
  );
  const appointmentsPreview = appointments.slice(0, 4);
  const peakConsultationPoint =
    consultationTrend.reduce<(typeof consultationTrend)[number] | null>((peak, point) => {
      if (!peak || point.consultations > peak.consultations) {
        return point;
      }

      return peak;
    }, null) ?? null;
  const metricItems = useMemo<DashboardMetricConfig[]>(
    () => [
      {
        icon: 'users',
        label: 'Total Patients',
        value: metrics?.totalPatients ?? 0,
        trend: metrics?.totalPatientsChange ?? 0,
        color: 'blue',
        format: 'number',
        description: `All patient profiles on SheHealy. Trend compares new signups in ${periodReference}.`,
      },
      {
        icon: 'doctor',
        label: 'Active Doctors',
        value: metrics?.activeDoctors ?? 0,
        trend: metrics?.activeDoctorsChange ?? 0,
        color: 'purple',
        format: 'number',
        description: `All doctor profiles on the platform. Trend compares doctor additions in ${periodReference}.`,
      },
      {
        icon: 'calendar',
        label: 'Consultations',
        value: metrics?.totalConsultations ?? 0,
        trend: metrics?.totalConsultationsChange ?? 0,
        color: 'teal',
        format: 'number',
        description: `Consultation notes recorded during ${periodReference}.`,
      },
      {
        icon: 'rupee',
        label: 'Revenue',
        value: metrics?.revenue ?? 0,
        trend: metrics?.revenueChange ?? 0,
        color: 'green',
        format: 'currency',
        description: `Captured payment value recorded during ${periodReference}.`,
      },
    ],
    [metrics, periodReference]
  );

  const consultationChart = showDashboardSkeleton ? (
    <DashboardChartSkeleton />
  ) : consultationTrend.length > 0 ? (
    <svg
      viewBox="0 0 400 250"
      className={styles.chartSvg}
      aria-label="Consultation trend chart"
    >
      <line
        x1="0"
        y1="200"
        x2="400"
        y2="200"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1"
      />
      {[50, 100, 150].map((y) => (
        <line
          key={y}
          x1="0"
          y1={y}
          x2="400"
          y2={y}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="1"
        />
      ))}
      {consultationTrend.map((point, index) => {
        const x = 24 + index * 60;
        const barHeight = (point.consultations / maxConsultations) * 140;
        const y = 200 - barHeight;

        return (
          <g key={point.label}>
            <rect
              x={x}
              y={y}
              width="34"
              height={barHeight}
              rx="6"
              fill={`rgba(174, 135, 239, ${0.35 + index * 0.08})`}
            />
            <text
              x={x + 17}
              y="230"
              textAnchor="middle"
              fontSize="12"
              fill="rgba(255,255,255,0.55)"
            >
              {point.label}
            </text>
            <text
              x={x + 17}
              y={Math.max(y - 8, 24)}
              textAnchor="middle"
              fontSize="11"
              fill="rgba(255,255,255,0.72)"
            >
              {point.consultations}
            </text>
          </g>
        );
      })}
    </svg>
  ) : (
    <div className={styles.loadingText}>No consultation data yet</div>
  );

  const handleExport = () => {
    const data = {
      period: getPeriodLabel(period),
      generatedAt,
      metrics,
      appointments,
      topDoctors,
      activityLog,
      statusItems,
      consultationTrend,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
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
            {generatedAt ? ` · refreshed ${formatRelativeTime(generatedAt)}` : ''}
          </p>
        </div>
        <div className={styles.headerRight}>
          <div className={styles.headerControls}>
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value as PeriodType)}
              className={styles.periodSelector}
              aria-label="Select reporting period"
            >
              <option value="today">Today</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
              <option value="90days">Last 90 Days</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              className={styles.exportButton}
              disabled={showDashboardSkeleton}
              title="Export dashboard data"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
          <p>Could not refresh the latest admin data. Showing the most recent snapshot instead.</p>
        </div>
      ) : null}

      <div className={styles.metricsSection}>
        <div className={styles.metricsGrid}>
          {showDashboardSkeleton
            ? Array.from({ length: 4 }, (_, index) => <DashboardMetricSkeletonCard key={index} />)
            : metricItems.map((metric) => (
              <div
                key={metric.label}
                className={`${styles.metricCardEnhanced} ${styles[`metric-${metric.color}`]}`}
              >
                <div className={styles.metricCardInner}>
                  <div className={styles.metricIconWrapper}>
                    <svg
                      className={styles.metricCardIcon}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                    >
                      {metric.icon === 'users' ? (
                        <>
                          <circle cx="12" cy="8" r="4" strokeWidth="2" />
                          <path d="M 4 20 Q 4 16 12 16 Q 20 16 20 20" strokeWidth="2" />
                        </>
                      ) : null}
                      {metric.icon === 'doctor' ? (
                        <>
                          <circle cx="12" cy="7.5" r="3.25" strokeWidth="2" />
                          <path d="M 6 20 Q 6 14.5 12 14.5 Q 18 14.5 18 20" strokeWidth="2" />
                          <path d="M 18.5 6.5 V 11.5" strokeWidth="1.8" strokeLinecap="round" />
                          <path d="M 16 9 H 21" strokeWidth="1.8" strokeLinecap="round" />
                        </>
                      ) : null}
                      {metric.icon === 'calendar' ? (
                        <>
                          <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth="2" />
                          <path d="M 3 10 L 21 10" strokeWidth="2" />
                          <path d="M 7 14 L 7 18" strokeWidth="2" />
                          <path d="M 12 14 L 12 18" strokeWidth="2" />
                          <path d="M 17 14 L 17 18" strokeWidth="2" />
                        </>
                      ) : null}
                      {metric.icon === 'rupee' ? (
                        <>
                          <path d="M 7 6 H 17" strokeWidth="2" strokeLinecap="round" />
                          <path d="M 7 10 H 16" strokeWidth="2" strokeLinecap="round" />
                          <path d="M 9 6 C 13.5 6 15 7.5 15 10 C 15 12.5 13 14 10.5 14 H 9" strokeWidth="2" strokeLinecap="round" />
                          <path d="M 9 14 L 16.5 20" strokeWidth="2" strokeLinecap="round" />
                        </>
                      ) : null}
                    </svg>
                  </div>
                  <div className={styles.metricContent}>
                    <p className={styles.metricLabel}>{metric.label}</p>
                    <div className={styles.metricValueRow}>
                      <span className={styles.metricValueLarge}>
                        {metric.format === 'currency'
                          ? formatCurrency(metric.value)
                          : metric.value.toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`${styles.metricTrendBadge} ${
                          metric.trend >= 0 ? '' : styles.trendDown
                        }`}
                      >
                        {metric.trend >= 0 ? '+' : ''}
                        {metric.trend.toFixed(1)}%
                      </span>
                    </div>
                    <p className={styles.metricCardSubtext}>{metric.description}</p>
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>

      <section className={styles.workspaceSection} aria-label="Admin dashboard views">
        <div className={styles.workspaceTabs} role="tablist" aria-label="Dashboard sections">
          {[
            {
              id: 'overview' as const,
              label: 'Overview',
              description: 'Monitor volume and upcoming sessions',
            },
            {
              id: 'analytics' as const,
              label: 'Analytics',
              description: 'Review doctor, status, and activity breakdowns',
            },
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
                className={`${styles.workspaceTab} ${isActive ? styles.workspaceTabActive : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className={styles.workspaceTabLabel}>{tab.label}</span>
                <span className={styles.workspaceTabDescription}>{tab.description}</span>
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
          {activeTab === 'overview' ? (
            <>
              <div className={styles.workspaceIntro}>
                <div>
                  <p className={styles.workspaceEyebrow}>Overview</p>
                  <h3 className={styles.workspaceTitle}>Consultation and appointment flow</h3>
                  <p className={styles.workspaceDescription}>
                    Track consultation momentum alongside the next appointments in queue.
                  </p>
                </div>
              </div>

              <div className={styles.overviewGrid}>
                <section className={`${styles.card} ${styles.workspaceFeatureCard}`}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Consultation volume</h4>
                      <p className={styles.cardSubtitle}>
                        Six-month consultation activity with the current peak highlighted
                      </p>
                    </div>
                  </div>

                  <div className={styles.overviewStatsRow}>
                    {showDashboardSkeleton ? (
                      <DashboardStatsSkeletonRow />
                    ) : (
                      <>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>Consultations</span>
                          <strong className={styles.overviewStatValue}>
                            {(metrics?.totalConsultations ?? 0).toLocaleString('en-IN')}
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>Busiest month</span>
                          <strong className={styles.overviewStatValue}>
                            {peakConsultationPoint
                              ? `${peakConsultationPoint.label} · ${peakConsultationPoint.consultations}`
                              : 'Waiting for data'}
                          </strong>
                        </div>
                        <div className={styles.overviewStat}>
                          <span className={styles.overviewStatLabel}>Reporting window</span>
                          <strong className={styles.overviewStatValue}>{getPeriodLabel(period)}</strong>
                        </div>
                      </>
                    )}
                  </div>

                  <div className={styles.chartCanvas}>{consultationChart}</div>
                </section>

                <aside className={`${styles.card} ${styles.workspaceSideCard}`}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Recent appointments</h4>
                      <p className={styles.cardSubtitle}>
                        {showDashboardSkeleton
                          ? 'Loading the next set of booked sessions'
                          : appointments.length > 0
                            ? `${appointments.length} appointments scheduled next`
                            : 'No appointments are scheduled right now'}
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
                          <article key={appointment.id} className={styles.overviewAppointmentCard}>
                            <div className={styles.overviewAppointmentHeader}>
                              <div className={styles.cellAvatar}>
                                {getInitials(appointment.patientName)}
                              </div>
                              <div className={styles.overviewAppointmentIdentity}>
                                <p className={styles.overviewAppointmentName}>
                                  {appointment.patientName}
                                </p>
                                <p className={styles.overviewAppointmentSubline}>
                                  With {appointment.doctorName}
                                </p>
                              </div>
                              <span
                                className={`${styles.statusBadge} ${
                                  styles[`status-${appointment.status}`] ?? ''
                                }`}
                              >
                                {appointment.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className={styles.overviewAppointmentMeta}>
                              {timing.date} · {timing.time}
                            </p>
                          </article>
                        );
                      })
                    ) : (
                      <div className={styles.loadingText}>No appointments scheduled</div>
                    )}
                  </div>
                </aside>
              </div>
            </>
          ) : (
            <>
              <div className={styles.workspaceIntro}>
                <div>
                  <p className={styles.workspaceEyebrow}>Analytics</p>
                  <h3 className={styles.workspaceTitle}>Detailed operational analytics</h3>
                  <p className={styles.workspaceDescription}>
                    Dive into consultation performance, doctor rankings, platform health, and
                    recent activity.
                  </p>
                </div>
              </div>

              <div className={styles.analyticsGrid}>
                <section className={`${styles.card} ${styles.analyticsWideCard}`}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Consultation trend</h4>
                      <p className={styles.cardSubtitle}>
                        Monthly consultation volume across the last six months
                      </p>
                    </div>
                  </div>
                  <div className={styles.chartCanvas}>{consultationChart}</div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Top doctors</h4>
                      <p className={styles.cardSubtitle}>
                        Ranked by consultations in the selected period
                      </p>
                    </div>
                  </div>
                  <div className={styles.performanceList}>
                    {showDashboardSkeleton ? (
                      <DashboardDoctorsSkeletonList />
                    ) : topDoctors.length > 0 ? (
                      topDoctors.map((doctor) => (
                        <div key={doctor.id} className={styles.performanceItem}>
                          <div className={styles.performanceAvatar}>{getInitials(doctor.name)}</div>
                          <div className={styles.performanceInfo}>
                            <p className={styles.performanceName}>{doctor.name}</p>
                            <p className={styles.performanceSpecialty}>{doctor.specialty}</p>
                          </div>
                          <div className={styles.performanceStats}>
                            <div className={styles.performanceStat}>
                              <span className={styles.performanceNumber}>
                                {doctor.consultations}
                              </span>
                              <span className={styles.performanceLabel}>consultations</span>
                            </div>
                            <div className={styles.performanceStat}>
                              {doctor.rating === null ? (
                                <span className={styles.ratingText}>No ratings yet</span>
                              ) : (
                                <>
                                  <div className={styles.ratingStars}>
                                    {Array.from({ length: 5 }, (_, index) => (
                                      <svg
                                        key={index}
                                        className={`${styles.starIcon} ${
                                          index < Math.round(doctor.rating ?? 0)
                                            ? styles.starFilled
                                            : ''
                                        }`}
                                        viewBox="0 0 24 24"
                                      >
                                        <path d="M 12 2 L 15 8 L 22 9 L 17 14 L 18 21 L 12 18 L 6 21 L 7 14 L 2 9 L 9 8 L 12 2" />
                                      </svg>
                                    ))}
                                  </div>
                                  <span className={styles.ratingText}>
                                    {doctor.rating.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className={styles.loadingText}>No doctors found for this period</div>
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Platform status</h4>
                      <p className={styles.cardSubtitle}>Operational health across the admin desk</p>
                    </div>
                  </div>
                  <div className={styles.statusGrid}>
                    {showDashboardSkeleton ? (
                      <DashboardStatusSkeletonGrid />
                    ) : (
                      statusItems.map((item) => (
                        <div key={item.label} className={styles.statusItem}>
                          <div className={styles.statusItemContent}>
                            <p className={styles.statusItemLabel}>{item.label}</p>
                            <p className={styles.statusItemValue}>{item.value}</p>
                            <p className={styles.cardSubtitle}>{item.detail}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h4 className={styles.cardTitle}>Recent activity</h4>
                      <p className={styles.cardSubtitle}>What changed most recently across the platform</p>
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
                            <p className={styles.timelineTitle}>{activity.title}</p>
                            <p className={styles.timelineTime}>
                              {formatRelativeTime(activity.timestamp)}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className={styles.loadingText}>No recent admin activity yet</div>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
