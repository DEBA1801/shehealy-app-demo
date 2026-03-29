'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/components/GlobalSignOutButton';
import styles from '@/src/components/DoctorPortalHeader.module.css';

export default function DoctorPortalHeader() {
  const pathname = usePathname();

  if (
    !pathname ||
    pathname.startsWith('/doctor/auth') ||
    pathname.startsWith('/doctor/onboarding') ||
    pathname.startsWith('/admin')
  ) {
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
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/doctor/availability') ? styles.navLinkActive : ''
            }`.trim()}
            href="/doctor/availability"
          >
            Availability
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/doctor/patients') ||
              pathname.startsWith('/doctor/consultations')
                ? styles.navLinkActive
                : ''
            }`.trim()}
            href="/doctor/patients"
          >
            Patients
          </Link>
          <Link className={styles.accountLink} href="/auth?type=doctor">
            Account
          </Link>
          <GlobalSignOutButton
            className={styles.accountButton}
            redirectTo="/auth?type=doctor"
          />
        </nav>
      </div>
    </header>
  );
}
