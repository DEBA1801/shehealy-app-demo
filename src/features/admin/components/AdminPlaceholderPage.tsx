import AdminWorkspaceFrame from '@/src/features/admin/components/AdminWorkspaceFrame';
import styles from '@/src/features/admin/components/AdminPortalPage.module.css';

type AdminPlaceholderPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  placeholderTitle: string;
  placeholderBody: string;
};

export default function AdminPlaceholderPage({
  eyebrow,
  title,
  description,
  placeholderTitle,
  placeholderBody,
}: AdminPlaceholderPageProps) {
  return (
    <AdminWorkspaceFrame eyebrow={eyebrow} title={title} description={description}>
      <section className={styles.panel}>
        <div className={styles.emptyState}>
          <p className={styles.noticeTitle}>{placeholderTitle}</p>
          <p className={styles.helperText}>{placeholderBody}</p>
        </div>
      </section>
    </AdminWorkspaceFrame>
  );
}
