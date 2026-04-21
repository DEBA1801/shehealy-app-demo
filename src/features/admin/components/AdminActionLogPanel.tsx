'use client';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';
import {
  formatAdminDateTime,
  type AdminActionLogRecord,
} from '@/src/features/admin/lib/adminDoctors';

type AdminActionLogPanelProps = {
  title?: string;
  actions: AdminActionLogRecord[];
};

export default function AdminActionLogPanel({
  title = 'Recent admin activity',
  actions,
}: AdminActionLogPanelProps) {
  return (
    <section className={styles.panel}>
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.sectionEyebrow}>Audit</p>
          <h2 className={styles.sectionTitle}>{title}</h2>
          <p className={styles.sectionBody}>Every admin action stays attributable.</p>
        </div>
      </div>

      {actions.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.noticeTitle}>No admin actions yet</p>
          <p className={styles.helperText}>
            Actions taken on this record will appear here once the workflow is used.
          </p>
        </div>
      ) : (
        <div className={styles.timelineList}>
          {actions.map((action) => (
            <article key={action.id} className={styles.timelineItem}>
              <div className={styles.timelineHeader}>
                <div>
                  <h3 className={styles.timelineTitle}>
                    {action.action_type.replace(/_/g, ' ')}
                  </h3>
                  <p className={styles.timelineMeta}>
                    {action.actor.full_name ?? action.actor.email ?? 'Admin'} •{' '}
                    {formatAdminDateTime(action.created_at)}
                  </p>
                </div>
              </div>
              {action.reason ? (
                <p className={styles.timelineBody}>{action.reason}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
