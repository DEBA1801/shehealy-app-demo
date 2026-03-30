'use client';

import Link from 'next/link';

import styles from '@/src/features/patient/components/PatientPortalPage.module.css';

type PortalLoadingStateProps = {
  title: string;
  body: string;
};

type PortalEmptyStateProps = {
  title: string;
  body: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
};

export function PortalLoadingState({
  title,
  body,
}: PortalLoadingStateProps) {
  return (
    <section className={styles.infoCard}>
      <div className={styles.loadingHeader}>
        <div className={`${styles.loadingLine} ${styles.loadingLineWide}`} />
        <div className={styles.loadingLine} />
      </div>
      <div className={styles.loadingGrid}>
        <article className={styles.loadingCard}>
          <div className={styles.loadingRow}>
            <div className={`${styles.loadingLine} ${styles.loadingLineShort}`} />
            <div className={`${styles.loadingLine} ${styles.loadingPill}`} />
          </div>
          <div className={styles.loadingStack}>
            <div className={`${styles.loadingLine} ${styles.loadingLineWide}`} />
            <div className={styles.loadingLine} />
            <div className={`${styles.loadingLine} ${styles.loadingLineMedium}`} />
          </div>
        </article>
        <article className={styles.loadingCard}>
          <div className={styles.loadingRow}>
            <div className={`${styles.loadingLine} ${styles.loadingLineShort}`} />
            <div className={`${styles.loadingLine} ${styles.loadingPill}`} />
          </div>
          <div className={styles.loadingStack}>
            <div className={`${styles.loadingLine} ${styles.loadingLineWide}`} />
            <div className={styles.loadingLine} />
            <div className={`${styles.loadingLine} ${styles.loadingLineMedium}`} />
          </div>
        </article>
      </div>

      <div>
        <h2 className={styles.sectionTitle}>{title}</h2>
        <p className={styles.sectionBody}>{body}</p>
      </div>
    </section>
  );
}

export function PortalEmptyState({
  title,
  body,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: PortalEmptyStateProps) {
  return (
    <div className={styles.emptyCard}>
      <div className={styles.emptyIcon}>+</div>
      <p className={styles.emptyTitle}>{title}</p>
      <p className={styles.emptyBody}>{body}</p>
      {primaryHref && primaryLabel ? (
        <div className={styles.emptyActions}>
          <Link className={styles.inlineLink} href={primaryHref}>
            {primaryLabel}
          </Link>
          {secondaryHref && secondaryLabel ? (
            <Link className={styles.inlineLinkMuted} href={secondaryHref}>
              {secondaryLabel}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
