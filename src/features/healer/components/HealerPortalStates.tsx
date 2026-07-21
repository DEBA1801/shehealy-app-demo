'use client';

import styles from './HealerPortalPage.module.css';

type HealerPortalLoadingStateProps = {
  title: string;
  body: string;
  showHero?: boolean;
  metricCount?: number;
  panelCount?: number;
};


export function HealerPortalLoadingState({
  title,
  body: _body,
  showHero = false,
}: HealerPortalLoadingStateProps) {
  return (
    <>
      {showHero ? (
        <section className={`${styles.hero} ${styles.dashboardHero}`}>
          <div className={styles.heroCopy}>
            <h1 className={styles.title}>Practitioner Space</h1>
          </div>
        </section>
      ) : null}

      <section className={styles.infoCard}>
        <div className={styles.spinnerWrap} role="status" aria-label={title}>
          <span className={styles.spinnerRing} />
          <span className={styles.spinnerCore} />
          <span className={styles.spinnerPulse} />
          <span className={styles.srOnly}>{title}</span>
        </div>
      </section>
    </>
  );
}


