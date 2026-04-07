import type { ReactNode } from 'react';

import styles from '@/src/features/admin/components/AdminPortalPage.module.css';

type AdminWorkspaceFrameProps = {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
};

export default function AdminWorkspaceFrame({
  eyebrow,
  title,
  description,
  actions,
  children,
}: AdminWorkspaceFrameProps) {
  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.workspaceHeader}>
          <div className={styles.workspaceHeaderRow}>
            <div>
              {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
              <h1 className={styles.workspaceTitle}>{title}</h1>
              <p className={styles.workspaceBody}>{description}</p>
            </div>
            {actions ? <div className={styles.workspaceActions}>{actions}</div> : null}
          </div>
        </section>

        <div className={styles.workspaceStack}>{children}</div>
      </div>
    </main>
  );
}
