'use client';

import Link from 'next/link';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import { useAdminAppointmentDetail } from '@/src/features/admin/hooks/useAdminAppointmentDetail';
import {
  getAdminAppointmentStatusLabel,
  type AdminAppointmentStatus,
} from '@/src/features/admin/lib/adminAppointments';
import { formatAdminDateTime } from '@/src/features/admin/lib/adminDoctors';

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

function DetailItem({ label, value }: { label: string; value: string | null }) {
  return (
    <article className={styles.detailInfoItem}>
      <p className={styles.detailInfoLabel}>{label}</p>
      <p className={styles.detailInfoValue}>{value || 'Not available'}</p>
    </article>
  );
}

function formatModeLabel(mode: string): string {
  return mode.replace(/_/g, ' ');
}

export default function AdminAppointmentDetailPage({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const { detail, loading, error } = useAdminAppointmentDetail(appointmentId);

  if (loading) {
    return (
      <div className={styles.detailWorkspace}>
        <section className={styles.detailPlaceholder}>
          <p className={styles.sectionEyebrow}>Appointment detail</p>
          <h2 className={styles.sectionTitle}>Loading appointment</h2>
          <p className={styles.sectionBody}>
            Pulling together appointment, patient, doctor, and payment data.
          </p>
        </section>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className={styles.detailWorkspace}>
        <section className={styles.detailPlaceholder}>
          <p className={styles.sectionEyebrow}>Appointment detail</p>
          <h2 className={styles.sectionTitle}>Appointment unavailable</h2>
          <p className={styles.sectionBody}>
            {error ?? 'This appointment could not be loaded.'}
          </p>
          <div className={styles.actionRow}>
            <Link href="/admin?workspace=appointments" className={styles.secondaryButton}>
              Back to appointments
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const paymentAmount =
    detail.payment?.amount_subunits !== undefined && detail.payment?.amount_subunits !== null
      ? detail.payment.amount_subunits / 100
      : detail.final_price_amount;
  const paymentCurrency = detail.payment?.currency ?? detail.currency;
  const note = detail.consultation_note;

  return (
    <div className={styles.detailWorkspace}>
      <section className={styles.detailHero}>
        <div className={styles.detailHeroMain}>
          <div className={styles.detailHeroCopy}>
            <div>
              <p className={styles.sectionEyebrow}>Appointment detail</p>
              <h2 className={styles.detailTitle}>
                {formatModeLabel(detail.consultation_mode)} consultation
              </h2>
              <p className={styles.detailSubmeta}>
                {formatAdminDateTime(detail.starts_at)} with {detail.doctor.full_name}
              </p>
            </div>

            <div className={styles.detailBadgeRow}>
              <span
                className={`${styles.statusBadge} ${getAppointmentToneClass(
                  detail.status
                )}`.trim()}
              >
                {getAdminAppointmentStatusLabel(detail.status)}
              </span>
              <span className={styles.neutralBadge}>
                {detail.payment?.status?.replace(/_/g, ' ') ?? 'No payment record'}
              </span>
              {detail.discount_coupon_code ? (
                <span className={styles.neutralBadge}>
                  Coupon {detail.discount_coupon_code}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className={styles.detailHeroAside}>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Patient</p>
            <p className={styles.summaryValue}>{detail.patient.full_name}</p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Doctor</p>
            <p className={styles.summaryValue}>{detail.doctor.full_name}</p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Amount</p>
            <p className={styles.summaryValue}>
              {formatMoney(paymentAmount, paymentCurrency)}
            </p>
          </div>
        </div>
      </section>

      <section className={styles.detailContentGrid}>
        <div className={styles.detailPrimaryColumn}>
          <article className={styles.tableSection}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Patient Data</p>
                <h2 className={styles.sectionTitle}>{detail.patient.full_name}</h2>
              </div>
            </div>
            <div className={styles.detailInfoGrid}>
              <DetailItem label="Email" value={detail.patient.email} />
              <DetailItem label="Phone" value={detail.patient.phone_number} />
              <DetailItem label="Gender" value={detail.patient.gender} />
              <DetailItem label="Date of birth" value={detail.patient.date_of_birth} />
              <DetailItem
                label="Patient since"
                value={formatAdminDateTime(detail.patient.created_at)}
              />
              <DetailItem label="Patient ID" value={detail.patient.user_id} />
            </div>
          </article>

          <article className={styles.tableSection}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Doctor Data</p>
                <h2 className={styles.sectionTitle}>{detail.doctor.full_name}</h2>
              </div>
            </div>
            <div className={styles.detailInfoGrid}>
              <DetailItem label="Email" value={detail.doctor.email} />
              <DetailItem label="Title" value={detail.doctor.title} />
              <DetailItem label="Specialization" value={detail.doctor.specialization} />
              <DetailItem label="City" value={detail.doctor.city} />
              <DetailItem
                label="Experience"
                value={
                  detail.doctor.experience_years !== null
                    ? `${detail.doctor.experience_years} years`
                    : null
                }
              />
              <DetailItem
                label="Fee"
                value={formatMoney(detail.doctor.fee_amount, detail.doctor.fee_currency)}
              />
              <DetailItem label="Directory slug" value={detail.doctor.slug} />
              <DetailItem label="Doctor ID" value={detail.doctor.user_id} />
            </div>
          </article>
        </div>

        <aside className={styles.detailSecondaryColumn}>
          <article className={styles.tableSection}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Appointment</p>
                <h2 className={styles.sectionTitle}>Booking details</h2>
              </div>
            </div>
            <div className={styles.detailInfoGrid}>
              <DetailItem label="Starts" value={formatAdminDateTime(detail.starts_at)} />
              <DetailItem label="Ends" value={formatAdminDateTime(detail.ends_at)} />
              <DetailItem label="Booked at" value={formatAdminDateTime(detail.booked_at)} />
              <DetailItem label="Created at" value={formatAdminDateTime(detail.created_at)} />
              <DetailItem label="Mode" value={formatModeLabel(detail.consultation_mode)} />
              <DetailItem label="Appointment ID" value={detail.id} />
            </div>
          </article>

          <article className={styles.tableSection}>
            <div className={styles.sectionHeader}>
              <div>
                <p className={styles.sectionEyebrow}>Payment</p>
                <h2 className={styles.sectionTitle}>Pricing</h2>
              </div>
            </div>
            <div className={styles.detailInfoGrid}>
              <DetailItem
                label="Base amount"
                value={formatMoney(detail.base_price_amount, detail.currency)}
              />
              <DetailItem
                label="Discount"
                value={formatMoney(detail.discount_amount, detail.currency)}
              />
              <DetailItem
                label="Final amount"
                value={formatMoney(detail.final_price_amount, detail.currency)}
              />
              <DetailItem label="Coupon" value={detail.discount_coupon_code} />
              <DetailItem
                label="Payment amount"
                value={formatMoney(paymentAmount, paymentCurrency)}
              />
              <DetailItem
                label="Payment source"
                value={detail.payment?.payment_source_label ?? null}
              />
            </div>
          </article>
        </aside>
      </section>

      {detail.booking_notes || note ? (
        <section className={styles.tableSection}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.sectionEyebrow}>Clinical context</p>
              <h2 className={styles.sectionTitle}>Notes</h2>
            </div>
          </div>
          <div className={styles.detailInfoGrid}>
            <DetailItem label="Booking notes" value={detail.booking_notes} />
            <DetailItem label="Presenting concern" value={note?.presenting_concern ?? null} />
            <DetailItem label="Clinical observations" value={note?.clinical_observations ?? null} />
            <DetailItem label="Care plan" value={note?.care_plan ?? null} />
            <DetailItem label="Prescription" value={note?.prescription_text ?? null} />
            <DetailItem label="Follow up plan" value={note?.follow_up_plan ?? null} />
            <DetailItem label="Additional notes" value={note?.note_text ?? null} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
