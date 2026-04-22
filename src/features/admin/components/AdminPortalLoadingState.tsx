"use client";

import styles from "@/src/features/admin/components/AdminSurface.module.css";

type AdminPortalLoadingStateProps = {
  title?: string;
  body?: string;
};

function SidebarLoadingButton() {
  return (
    <div className={`${styles.sidebarButton} ${styles.cardSkeleton}`.trim()} aria-hidden="true">
      <div className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()} />
    </div>
  );
}

export default function AdminPortalLoadingState({
  title = "Loading the admin workspace",
  body = "Verifying your admin session and preparing oversight metrics, operational queues, and case activity.",
}: AdminPortalLoadingStateProps) {
  return (
    <main className={styles.dashboardShell}>
      <div className={styles.dashboardLayout}>
        <aside className={styles.sidebar} aria-hidden="true">
          <div className={styles.brandBlock}>
            <p className={styles.brandEyebrow}>SheHealy</p>
            <h1 className={styles.brandTitle}>Admin</h1>
          </div>

          <div className={styles.sidebarNav}>
            <SidebarLoadingButton />
            <SidebarLoadingButton />
          </div>

          <SidebarLoadingButton />
        </aside>

        <section className={styles.content}>
          <div className={styles.dashboardHeader}>
            <p className={styles.dashboardEyebrow}>Control center</p>
            <h2 className={styles.dashboardTitle}>{title}</h2>
            <p className={styles.loadingCopy}>{body}</p>
          </div>

          <section className={styles.metricsGrid} aria-hidden="true">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className={`${styles.metricCardEnhanced} ${styles.metricCardSkeleton}`.trim()}
              >
                <div className={styles.metricCardInner}>
                  <div
                    className={`${styles.metricIconWrapper} ${styles.skeletonShimmer}`.trim()}
                  />
                  <div className={styles.metricContent}>
                    <div
                      className={`${styles.metricSkeletonLabel} ${styles.skeletonShimmer}`.trim()}
                    />
                    <div className={styles.metricValueRow}>
                      <div
                        className={`${styles.metricSkeletonValue} ${styles.skeletonShimmer}`.trim()}
                      />
                      <div
                        className={`${styles.metricSkeletonBadge} ${styles.skeletonShimmer}`.trim()}
                      />
                    </div>
                    <div
                      className={`${styles.metricSkeletonSubtext} ${styles.skeletonShimmer}`.trim()}
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          <section className={styles.overviewGrid} aria-hidden="true">
            <article className={`${styles.card} ${styles.cardSkeleton}`.trim()}>
              <div className={styles.cardHeader}>
                <div className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()} />
                <div className={`${styles.badgeSkeleton} ${styles.skeletonShimmer}`.trim()} />
              </div>
              <div className={styles.performanceList}>
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className={styles.performanceItem}>
                    <div
                      className={`${styles.performanceAvatar} ${styles.skeletonShimmer}`.trim()}
                    />
                    <div className={styles.performanceInfo}>
                      <div
                        className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()}
                      />
                      <div
                        className={`${styles.lineSkeletonShort} ${styles.skeletonShimmer}`.trim()}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className={`${styles.card} ${styles.cardSkeleton}`.trim()}>
              <div className={styles.cardHeader}>
                <div className={`${styles.lineSkeletonMedium} ${styles.skeletonShimmer}`.trim()} />
                <div className={`${styles.badgeSkeleton} ${styles.skeletonShimmer}`.trim()} />
              </div>
              <div className={styles.chartSkeleton}>
                <div className={styles.chartSkeletonBars}>
                  {Array.from({ length: 6 }, (_, index) => (
                    <div
                      key={index}
                      className={`${styles.chartSkeletonBar} ${styles.skeletonShimmer}`.trim()}
                      style={{ height: `${56 + ((index % 4) + 1) * 28}px` }}
                    />
                  ))}
                </div>
                <div className={styles.chartSkeletonAxis}>
                  {Array.from({ length: 4 }, (_, index) => (
                    <div
                      key={index}
                      className={`${styles.chartSkeletonLine} ${styles.skeletonShimmer}`.trim()}
                    />
                  ))}
                </div>
              </div>
            </article>
          </section>
        </section>
      </div>
    </main>
  );
}
