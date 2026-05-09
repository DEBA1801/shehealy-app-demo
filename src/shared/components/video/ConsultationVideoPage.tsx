import Link from 'next/link';

import DoctorVideoPrescriptionDrawer from '@/src/shared/components/video/DoctorVideoPrescriptionDrawer';
import TwilioVideoRoom from '@/src/shared/components/video/TwilioVideoRoom';
import styles from '@/src/shared/components/video/ConsultationVideoPage.module.css';
import type { DoctorConsultationDetail } from '@/src/features/doctor/lib/doctorPortal';
import type {
  AppointmentVideoAccessState,
  AppointmentVideoBlockedReason,
  AppointmentVideoRole,
} from '@/src/shared/lib/videoConsultations';

type ConsultationVideoPageProps = {
  role: AppointmentVideoRole;
  appointmentId: string;
  access: AppointmentVideoAccessState;
  counterpartLabel: string;
  counterpartName: string;
  startsAt: string | null;
  status: string;
  mode: string;
  backHref: string;
  tokenEndpoint: string;
  doctorPrescriptionDetail?: DoctorConsultationDetail | null;
};

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return 'Not available';
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatModeLabel(mode: string): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode.replace(/_/g, ' ');
  }
}

function formatStatusLabel(status: string): string {
  if (status === 'no_show') {
    return 'Missed';
  }

  if (status === 'payment_pending') {
    return 'Payment pending';
  }

  if (status === 'payment_failed') {
    return 'Payment failed';
  }

  if (status === 'payment_expired') {
    return 'Payment expired';
  }

  return status.replace(/_/g, ' ');
}

function getBlockedReasonMessage(
  reason: AppointmentVideoBlockedReason | null,
  mode: string
): string {
  switch (reason) {
    case 'not_video_appointment':
      return `This appointment was booked for ${formatModeLabel(mode).toLowerCase()}, so a video room is not available.`;
    case 'payment_pending':
      return 'Payment must be verified before video access opens for this appointment.';
    case 'payment_failed':
      return 'Payment failed, so the video room is not available.';
    case 'payment_expired':
      return 'The payment window expired, so the video room is not available.';
    case 'appointment_cancelled':
      return 'This appointment was cancelled, so the video room is closed.';
    case 'appointment_missed':
      return 'This appointment was marked missed, so the video room is closed.';
    case 'appointment_ended':
      return 'This consultation has ended, so the video room is closed.';
    case 'appointment_not_ready':
    default:
      return 'The video room opens after the appointment is ready for consultation.';
  }
}

export default function ConsultationVideoPage({
  role,
  appointmentId,
  access,
  counterpartLabel,
  counterpartName,
  startsAt,
  status,
  mode,
  backHref,
  tokenEndpoint,
  doctorPrescriptionDetail = null,
}: ConsultationVideoPageProps) {
  const canJoin = access.can_join;
  const pageAudience = role === 'doctor' ? 'Doctor consultation room' : 'Patient consultation room';

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>{pageAudience}</p>
            <h1 className={styles.title}>Secure video consultation</h1>
            <p className={styles.body}>
              Appointment {appointmentId} is available here once consultation
              access has opened for both participants.
            </p>
          </div>
          <Link className={styles.backLink} href={backHref}>
            Back to appointment
          </Link>
        </header>

        <section className={styles.summary} aria-label="Consultation summary">
          <div className={styles.summaryItem}>
            <p className={styles.summaryLabel}>{counterpartLabel}</p>
            <p className={styles.summaryValue}>{counterpartName}</p>
          </div>
          <div className={styles.summaryItem}>
            <p className={styles.summaryLabel}>When</p>
            <p className={styles.summaryValue}>{formatDateTime(startsAt)}</p>
          </div>
          <div className={styles.summaryItem}>
            <p className={styles.summaryLabel}>Mode</p>
            <p className={styles.summaryValue}>{formatModeLabel(mode)}</p>
          </div>
          <div className={styles.summaryItem}>
            <p className={styles.summaryLabel}>Status</p>
            <p className={styles.summaryValue}>{formatStatusLabel(status)}</p>
          </div>
        </section>

        {canJoin ? (
          <>
            <TwilioVideoRoom
              tokenEndpoint={tokenEndpoint}
              expectedRoomName={access.room_name}
              sidePanelContent={
                role === "doctor" && doctorPrescriptionDetail ? (
                  <DoctorVideoPrescriptionDrawer
                    appointmentId={appointmentId}
                    initialDetail={doctorPrescriptionDetail}
                    triggerInSidebar
                  />
                ) : null
              }
            />
          </>
        ) : (
          <section className={styles.notice} aria-live="polite">
            <h2 className={styles.noticeTitle}>Video room unavailable</h2>
            <p className={styles.noticeBody}>
              {getBlockedReasonMessage(access.blocked_reason, mode)}
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
