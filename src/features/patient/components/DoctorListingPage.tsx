import Link from "next/link";

import styles from "@/src/features/patient/components/DoctorListingPage.module.css";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import { listDoctors } from "@/src/shared/lib/doctors";

function formatModeLabel(mode: string): string {
  switch (mode) {
    case "voice":
      return "Voice";
    case "video":
      return "Video";
    case "chat":
      return "Chat";
    case "in_person":
      return "In person";
    default:
      return mode;
  }
}

function formatFee(amount: number | null, currency: string | null): string {
  if (amount === null) {
    return "Fee on request";
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency ?? "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency ?? "INR"} ${amount}`;
  }
}

export default async function DoctorListingPage() {
  const doctors = await listDoctors();
  const bookableDoctors = doctors.filter((doctor) => doctor.slots.length > 0);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Doctor Listing</p>
            <h1 className={styles.title}>Find the right SheHealy doctor</h1>
            <p className={styles.body}>
              Browse doctors with open booking slots by support style, focus
              area, and availability. This page is designed to help patients
              understand who may be the best fit right now.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/patient">
              Back to portal
            </Link>
            <Link className={styles.secondaryAction} href="/saheli-session">
              Start new assessment
            </Link>
          </div>
        </section>

        <section className={styles.summaryRow}>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Doctors listed</p>
            <p className={styles.summaryValue}>{bookableDoctors.length}</p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Supports</p>
            <p className={styles.summaryValue}>
              Anxiety, burnout, postpartum, distress
            </p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Consultation modes</p>
            <p className={styles.summaryValue}>Video and voice</p>
          </div>
        </section>

        {bookableDoctors.length > 0 ? (
          <section className={styles.grid}>
            {bookableDoctors.map((doctor) => (
              <article key={doctor.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.identity}>
                    <ProfilePhoto
                      src={doctor.photoUrl}
                      alt={`${doctor.name} profile photo`}
                      size="md"
                    />
                    <div>
                      <p className={styles.city}>{doctor.city}</p>
                      <div className={styles.nameRow}>
                        <h2 className={styles.name}>{doctor.name}</h2>
                        <span className={styles.experience}>
                          {doctor.experienceYears} years
                        </span>
                      </div>
                      <p className={styles.role}>{doctor.title}</p>
                    </div>
                  </div>
                  <div className={styles.statusStack}>
                    <span className={styles.availabilityPill}>
                      {doctor.availabilityLabel}
                    </span>
                    <p className={styles.feeBadge}>
                      {formatFee(doctor.feeAmount, doctor.feeCurrency)}
                    </p>
                  </div>
                </div>

                <p className={styles.specialization}>{doctor.specialization}</p>
                <p className={styles.bio}>{doctor.bio}</p>

                <div className={styles.detailGrid}>
                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Focus areas</p>
                    <div className={styles.tagRow}>
                      {doctor.focusAreas.map((focus) => (
                        <span key={focus} className={styles.tag}>
                          {focus}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Languages</p>
                    <p className={styles.metaValue}>
                      {doctor.languages.join(", ")}
                    </p>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Consultation modes</p>
                    <p className={styles.metaValue}>
                      {doctor.consultationModes.map(formatModeLabel).join(", ")}
                    </p>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Next available</p>
                    <p className={styles.metaValue}>{doctor.nextAvailable}</p>
                  </div>
                </div>

                <div className={styles.actions}>
                  <span className={styles.helperText}>
                    Open profile to book a live slot.
                  </span>
                  <Link
                    className={styles.primaryButton}
                    scroll
                    href={`/patient/doctors/${doctor.id}`}
                  >
                    View profile
                  </Link>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className={styles.emptyState}>
            <h2>No doctors have open slots right now</h2>
            <p>
              Please check back later. Doctors with recurring availability will
              appear here as soon as their next bookable slots are generated.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
