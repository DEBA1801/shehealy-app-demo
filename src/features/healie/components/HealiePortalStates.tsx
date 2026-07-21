'use client';

import Link from 'next/link';

import styles from '@/src/features/healie/components/HealiePortalPage.module.css';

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
  body: _body,
}: PortalLoadingStateProps) {
  return (
    <section className={styles.infoCard}>
      <div className={styles.spinnerWrap} role="status" aria-label={title}>
        <span className={styles.spinnerRing} />
        <span className={styles.spinnerCore} />
        <span className={styles.spinnerPulse} />
        <span className={styles.srOnly}>{title}</span>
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
