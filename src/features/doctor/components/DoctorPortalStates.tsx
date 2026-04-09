'use client';

import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';

type DoctorPortalLoadingStateProps = {
  title: string;
  body: string;
  showHero?: boolean;
  metricCount?: number;
  panelCount?: number;
};

function LoadingLine({ className }: { className?: string }) {
  return <div className={[styles.loadingLine, className].filter(Boolean).join(' ')} />;
}

export function DoctorPortalLoadingState({
  title,
  body,
  showHero = false,
  metricCount = 4,
  panelCount = 2,
}: DoctorPortalLoadingStateProps) {
  return (
    <>
      {showHero ? (
        <section className={`${styles.hero} ${styles.dashboardHero}`}>
          <div className={styles.heroCopy}>
            <div className={styles.loadingHeader}>
              <LoadingLine className={styles.loadingLineShort} />
              <LoadingLine className={styles.loadingLineWide} />
              <LoadingLine className={styles.loadingLineMedium} />
            </div>
          </div>
        </section>
      ) : null}

      <section className={styles.infoCard}>
        <div className={styles.loadingHeader}>
          <LoadingLine className={styles.loadingLineWide} />
          <LoadingLine className={styles.loadingLineMedium} />
        </div>

        {metricCount > 0 ? (
          <div className={styles.loadingMetricBand}>
            {Array.from({ length: metricCount }, (_, index) => (
              <article key={index} className={styles.loadingMetricCard}>
                <LoadingLine className={styles.loadingLineShort} />
                <LoadingLine className={styles.loadingLineShortValue} />
                <LoadingLine className={styles.loadingLineMedium} />
              </article>
            ))}
          </div>
        ) : null}

        <div className={styles.loadingPanelGrid}>
          {Array.from({ length: panelCount }, (_, index) => (
            <article key={index} className={styles.loadingCard}>
              <div className={styles.loadingRow}>
                <LoadingLine className={styles.loadingLineShort} />
                <LoadingLine className={styles.loadingPill} />
              </div>
              <div className={styles.loadingStack}>
                <LoadingLine className={styles.loadingLineWide} />
                <LoadingLine className={styles.loadingLineMedium} />
                <LoadingLine />
              </div>
            </article>
          ))}
        </div>

        <div>
          <h2 className={styles.sectionTitle}>{title}</h2>
          <p className={styles.sectionBody}>{body}</p>
        </div>
      </section>
    </>
  );
}
