"use client";

import styles from "@/src/features/admin/components/AdminPortalPage.module.css";

type AdminInlineLoaderProps = {
  label?: string;
  fullPage?: boolean;
};

export default function AdminInlineLoader({
  label = "Loading",
  fullPage = false,
}: AdminInlineLoaderProps) {
  return (
    <div
      className={fullPage ? styles.loaderPage : styles.loaderInline}
      role="status"
      aria-live="polite"
    >
      <span className={styles.loaderSpinner} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
