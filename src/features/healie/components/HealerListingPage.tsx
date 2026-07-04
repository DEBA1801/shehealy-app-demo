import Link from "next/link";
import { Brain, Award } from "lucide-react";

import styles from "@/src/features/healie/components/HealerListingPage.module.css";
import ProfilePhoto from "@/src/shared/components/ProfilePhoto";
import { listHealers, type HealerRecord } from "@/src/shared/lib/healers";

function formatFee(healer: HealerRecord): string {
  if (healer.feeAmount === null || healer.feeAmount === 0) return "Free";
  const symbol = healer.feeCurrency === "INR" || !healer.feeCurrency ? "₹" : "$";
  return `${symbol}${healer.feeAmount}`;
}

export default async function HealerListingPage({ isPortal = true }: { isPortal?: boolean }) {
  const healers = await listHealers();
  const bookableHealers = healers.filter((healer) => healer.slots.length > 0);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1 className={styles.title}>
              Meet our Dedicated <br /> Team of <span className={styles.highlight}>Therapists</span>
            </h1>
            <p className={styles.body}>
              Connect with skilled Psychologists or Psychiatrists who truly listen and support your journey.
            </p>
          </div>

          {isPortal && (
            <div className={styles.heroActions}>
              <Link className={styles.primaryAction} href="/healie">
                Back to portal
              </Link>
              <Link className={styles.secondaryAction} href="/eiva-session">
                Start new assessment
              </Link>
            </div>
          )}
        </section>

        {bookableHealers.length > 0 ? (
          <section className={styles.grid}>
            {bookableHealers.map((healer) => (
              <article key={healer.id} className={styles.card}>
                <Link
                  className={styles.cardOverlayLink}
                  href={isPortal ? `/healie/healers/${healer.id}` : `/healers/${healer.id}`}
                  aria-label={`View profile of ${healer.name}`}
                />

                <div className={styles.feeBadge}>
                  <span className={styles.feeBadgeAmount}>{formatFee(healer)}</span>
                  {healer.feeAmount !== null && healer.feeAmount !== 0 && (
                    <span className={styles.feeBadgeLabel}> / session</span>
                  )}
                </div>

                <div className={styles.cardTop}>
                  <div className={styles.identity}>
                    <ProfilePhoto
                      src={healer.photoUrl}
                      alt={`${healer.name} profile photo`}
                      size="lg"
                      className={styles.profileImg}
                    />
                    <div className={styles.infoCol}>
                      <h2 className={styles.name}>{healer.name}</h2>
                      
                      <div className={styles.roleRow}>
                        <Brain className={styles.roleIcon} size={15} />
                        <span className={styles.roleText}>{healer.title}</span>
                      </div>
                      
                      <div className={styles.experienceRow}>
                        <Award className={styles.expIcon} size={15} />
                        <span className={styles.expText}>
                          {healer.experienceYears < 1 ? "Fresher" : `${healer.experienceYears} Years of Experience`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBottom}>
                  <div className={styles.languagesBlock}>
                    <span className={styles.metaLabel}>LANGUAGES:</span>
                    <span className={styles.languagesText}>
                      {healer.languages.join(", ")}
                    </span>
                  </div>

                  <div className={styles.expertiseBlock}>
                    <span className={styles.metaLabel}>EXPERTISE:</span>
                    <div className={styles.tagRow}>
                      {healer.focusAreas.map((focus) => (
                        <span key={focus} className={styles.tag}>
                          {focus}
                        </span>
                      ))}
                    </div>
                  </div>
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


