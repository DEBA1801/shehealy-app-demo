'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import styles from '@/src/components/DoctorPortalHeader.module.css';

export default function DoctorPortalHeader() {
  const pathname = usePathname();

  if (!pathname || pathname.startsWith('/doctor/auth')) {
    return null;
  }

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div>
          <Link className={styles.brand} href="/doctor">
            SheHealy Doctor Portal
          </Link>
          <p className={styles.caption}>Manage your profile and services</p>
        </div>

        <nav className={styles.nav}>
          <Link
            className={`${styles.navLink} ${pathname === '/doctor' ? styles.navLinkActive : ''}`.trim()}
            href="/doctor"
          >
            Dashboard
          </Link>
          <Link className={styles.accountLink} href="/doctor/auth">
            Account
          </Link>
        </nav>
      </div>
    </header>
  );
}
