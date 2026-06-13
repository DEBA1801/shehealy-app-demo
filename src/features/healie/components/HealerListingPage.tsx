import Link from "next/link";

import styles from "@/src/features/healie/components/HealerListingPage.module.css";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import { listHealers } from "@/src/shared/lib/healers";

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

export default async function HealerListingPage() {
  const healers = await listHealers();
  const bookableHealers = healers.filter((healer) => healer.slots.length > 0);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Healer Listing</p>
            <h1 className={styles.title}>Find the right Eiva healer</h1>
            <p className={styles.body}>
              Browse healers with open booking slots by support style, focus
              area, and availability. This page is designed to help healies
              understand who may be the best fit right now.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/healie">
              Back to portal
            </Link>
            <Link className={styles.secondaryAction} href="/eiva-session">
              Start new assessment
            </Link>
          </div>
        </section>

        <section className={styles.summaryRow}>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Healers listed</p>
            <p className={styles.summaryValue}>{bookableHealers.length}</p>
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

        {bookableHealers.length > 0 ? (
          <section className={styles.grid}>
            {bookableHealers.map((healer) => (
              <article key={healer.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.identity}>
                    <ProfilePhoto
                      src={healer.photoUrl}
                      alt={`${healer.name} profile photo`}
                      size="md"
                    />
                    <div>
                      <p className={styles.city}>{healer.city}</p>
                      <div className={styles.nameRow}>
                        <h2 className={styles.name}>{healer.name}</h2>
                        <span className={styles.experience}>
                          {healer.experienceYears} years
                        </span>
                      </div>
                      <p className={styles.role}>{healer.title}</p>
                    </div>
                  </div>
                  <div className={styles.statusStack}>
                    <span className={styles.availabilityPill}>
                      {healer.availabilityLabel}
                    </span>
                    <p className={styles.feeBadge}>
                      {formatFee(healer.feeAmount, healer.feeCurrency)}
                    </p>
                  </div>
                </div>

                <p className={styles.specialization}>{healer.specialization}</p>
                <p className={styles.bio}>{healer.bio}</p>

                <div className={styles.detailGrid}>
                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Focus areas</p>
                    <div className={styles.tagRow}>
                      {healer.focusAreas.map((focus) => (
                        <span key={focus} className={styles.tag}>
                          {focus}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Languages</p>
                    <p className={styles.metaValue}>
                      {healer.languages.join(", ")}
                    </p>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Consultation modes</p>
                    <p className={styles.metaValue}>
                      {healer.consultationModes.map(formatModeLabel).join(", ")}
                    </p>
                  </div>

                  <div className={styles.metaBlock}>
                    <p className={styles.metaLabel}>Next available</p>
                    <p className={styles.metaValue}>{healer.nextAvailable}</p>
                  </div>
                </div>

                <div className={styles.actions}>
                  <span className={styles.helperText}>
                    Open profile to book a live slot.
                  </span>
                  <Link
                    className={styles.primaryButton}
                    scroll
                    href={`/healie/healers/${healer.id}`}
                  >
                    View profile
                  </Link>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className={styles.emptyState}>
            <h2>No healers have open slots right now</h2>
            <p>
              Please check back later. Healers with recurring availability will
              appear here as soon as their next bookable slots are generated.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
