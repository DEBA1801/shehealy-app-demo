import Link from "next/link";

import styles from "@/src/features/healie/components/HealerListingPage.module.css";
import { listHealers } from "@/src/shared/lib/healers";
import HealerListingClient from "./HealerListingClient";

export default async function HealerListingPage({ isPortal = true }: { isPortal?: boolean }) {
  const healers = await listHealers();
  const bookableHealers = healers
    .filter((healer) => healer.slots.length > 0)
    .map((healer) => ({
      id: healer.id,
      name: healer.name,
      photoUrl: healer.photoUrl,
      title: healer.title,
      specialization: healer.specialization,
      focusAreas: healer.focusAreas,
      experienceYears: healer.experienceYears,
      languages: healer.languages,
      feeAmount: healer.feeAmount,
      feeCurrency: healer.feeCurrency,
    }));

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1 className={styles.title}>
              Meet our Dedicated Team of <span className={styles.highlight}>Therapists</span>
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

        <HealerListingClient healers={bookableHealers} isPortal={isPortal} />
      </div>
    </main>
  );
}

