'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import AdminInlineLoader from '@/src/features/admin/components/AdminInlineLoader';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import {
  prefetchAdminAppointments,
  useAdminAppointments,
} from '@/src/features/admin/hooks/useAdminAppointments';
import {
  getAdminAppointmentStatusFilterLabel,
  getAdminAppointmentStatusLabel,
  type AdminAppointmentListItem,
  type AdminAppointmentsResponse,
  type AdminAppointmentStatus,
  type AdminAppointmentStatusFilter,
} from '@/src/features/admin/lib/adminAppointments';
import { formatAdminDateTime } from '@/src/features/admin/lib/adminDoctors';

const STATUS_FILTERS: AdminAppointmentStatusFilter[] = [
  'all',
  'cancellation_requests',
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

function getAppointmentToneClass(status: AdminAppointmentStatus): string {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return styles.statusVerified;
    case 'cancelled':
    case 'no_show':
    case 'payment_failed':
    case 'payment_expired':
      return styles.statusRejected;
    case 'payment_pending':
    case 'requested':
    default:
      return styles.statusPending;
  }
}

function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null) {
    return 'Not listed';
  }

  const normalizedCurrency = currency?.trim().toUpperCase() || 'INR';

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: normalizedCurrency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${normalizedCurrency} ${amount}`;
  }
}

function formatPaymentStatus(status: string | null): string {
  return status ? status.replace(/_/g, ' ') : 'No payment record';
}

function formatModeLabel(mode: string): string {
  return mode.replace(/_/g, ' ');
}

function AppointmentRow({
  item,
  onOpen,
}: {
  item: AdminAppointmentListItem;
  onOpen: (appointmentId: string) => void;
}) {
  const pendingCancellationRequest = item.pending_cancellation_request;

  return (
    <tr
      className={styles.tableRow}
      onClick={() => onOpen(item.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(item.id);
        }
      }}
      tabIndex={0}
    >
      <td data-label="Appointment">
        <p className={styles.nameValue}>{formatAdminDateTime(item.starts_at)}</p>
        <p className={styles.detailMeta}>{formatModeLabel(item.consultation_mode)}</p>
      </td>
      <td data-label="Patient">
        <p className={styles.nameValue}>{item.patient.full_name}</p>
        <p className={styles.detailMeta}>{item.patient.email ?? 'Email unavailable'}</p>
      </td>
      <td data-label="Doctor">
        <p className={styles.nameValue}>{item.doctor.full_name}</p>
        <p className={styles.detailMeta}>{item.doctor.email ?? 'Email unavailable'}</p>
      </td>
      <td data-label="Status">
        <div className={styles.statusCell}>
          <span
            className={`${styles.statusBadge} ${getAppointmentToneClass(
              item.status
            )}`.trim()}
          >
            {getAdminAppointmentStatusLabel(item.status)}
          </span>
          {pendingCancellationRequest ? (
            <span className={styles.neutralBadge}>
              Patient requested cancellation
            </span>
          ) : null}
        </div>
      </td>
      <td data-label="Payment">
        <p className={styles.nameValue}>
          {formatMoney(item.final_price_amount, item.currency)}
        </p>
        <p className={styles.detailMeta}>
          {formatPaymentStatus(item.payment_status)}
          {pendingCancellationRequest
            ? ` • Requested ${formatAdminDateTime(pendingCancellationRequest.requested_at)}`
            : ''}
        </p>
      </td>
    </tr>
  );
}

type AdminAppointmentsPageProps = {
  initialAppointments?: Extract<AdminAppointmentsResponse, { items: unknown[] }> | null;
};

export default function AdminAppointmentsPage({
  initialAppointments = null,
}: AdminAppointmentsPageProps) {
  const router = useRouter();
  const [selectedFilter, setSelectedFilter] =
    useState<AdminAppointmentStatusFilter>('all');
  const [page, setPage] = useState(1);
  const { appointments, loading, error } = useAdminAppointments(
    {
      nextPath: '/admin?workspace=appointments',
      status: selectedFilter,
      page,
      limit: 20,
    },
    initialAppointments
  );

  function openAppointment(appointmentId: string) {
    router.push(`/admin/appointments/${appointmentId}`);
  }

  function warmFilter(filter: AdminAppointmentStatusFilter) {
    prefetchAdminAppointments({
      nextPath: '/admin?workspace=appointments',
      status: filter,
      page: 1,
      limit: 20,
    });
  }

  return (
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.sectionEyebrow}>Appointment operations</p>
            <h2 className={styles.sectionTitle}>Appointments overview</h2>
            <p className={styles.sectionBody}>
              Review the latest consultations, payment state, and appointment status
              before opening the full appointment record.
            </p>
          </div>
        </div>
      </section>

      <section
        className={`${styles.tableSection} ${styles.appointmentsTableSection}`.trim()}
      >
        <div className={styles.couponTableHeader}>
          <div>
            <p className={styles.tableTotalLabel}>Total appointments</p>
            <p className={styles.tableTotalValue}>{appointments.summary.all}</p>
          </div>

          <div className={styles.couponFilterGroup} aria-label="Filter appointments">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`${styles.couponFilterButton} ${
                  selectedFilter === filter ? styles.couponFilterButtonActive : ''
                }`.trim()}
                onClick={() => {
                  setSelectedFilter(filter);
                  setPage(1);
                }}
                onFocus={() => warmFilter(filter)}
                onMouseEnter={() => warmFilter(filter)}
                onPointerDown={() => warmFilter(filter)}
              >
                <span>{getAdminAppointmentStatusFilterLabel(filter)}</span>
                <span className={styles.couponFilterCount}>
                  {appointments.summary[filter]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className={styles.errorBanner}>
            <p className={styles.noticeTitle}>Appointments error</p>
            <p className={styles.helperText}>{error}</p>
          </div>
        ) : null}

        <div className={`${styles.tableWrap} ${styles.appointmentsTableWrap}`.trim()}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Appointment</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Status</th>
                <th>Payment</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    <AdminInlineLoader label="Loading appointments" />
                  </td>
                </tr>
              ) : null}

              {!loading && appointments.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.emptyCell}>
                    No appointments match this view yet.
                  </td>
                </tr>
              ) : null}

              {!loading
                ? appointments.items.map((item) => (
                    <AppointmentRow
                      key={item.id}
                      item={item}
                      onOpen={openAppointment}
                    />
                  ))
                : null}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationBar}>
          <div className={styles.paginationMeta}>
            Showing {appointments.items.length} of {appointments.total} appointment
            {appointments.total === 1 ? '' : 's'}.
          </div>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1 || loading}
            >
              Previous
            </button>
            <button
              type="button"
              className={`${styles.secondaryButton} ${styles.paginationButton}`.trim()}
              onClick={() => setPage((current) => current + 1)}
              disabled={!appointments.has_more || loading}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
