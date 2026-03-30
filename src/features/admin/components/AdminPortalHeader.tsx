'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import styles from '@/src/features/admin/components/AdminPortalHeader.module.css';

export default function AdminPortalHeader() {
  const pathname = usePathname();

  if (!pathname || !pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div>
          <Link className={styles.brand} href="/admin/doctors">
            SheHealy Admin
          </Link>
          <p className={styles.caption}>Review and verify platform access</p>
        </div>

        <nav className={styles.nav}>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/admin/doctors') ? styles.navLinkActive : ''
            }`.trim()}
            href="/admin/doctors"
          >
            Doctor reviews
          </Link>
          <GlobalSignOutButton
            className={styles.accountButton}
            redirectTo="/auth"
          />
        </nav>
      </div>
    </header>
  );
}
