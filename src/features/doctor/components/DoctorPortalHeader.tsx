'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import styles from '@/src/features/doctor/components/DoctorPortalHeader.module.css';

export default function DoctorPortalHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const hidden =
    !pathname ||
    pathname.startsWith('/doctor/auth') ||
    pathname.startsWith('/doctor/onboarding') ||
    pathname.startsWith('/admin');

  if (hidden) {
    return null;
  }

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div className={styles.topRow}>
          <div className={styles.brandBlock}>
            <Link className={styles.brand} href="/doctor">
              SheHealy Doctor Portal
            </Link>
            <p className={styles.caption}>Manage your profile and services</p>
          </div>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close doctor navigation menu' : 'Open doctor navigation menu'}
            className={styles.menuButton}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span className={styles.menuIcon}>
              <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineTopOpen : ''}`.trim()} />
              <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineMiddleOpen : ''}`.trim()} />
              <span className={`${styles.menuLine} ${mobileMenuOpen ? styles.menuLineBottomOpen : ''}`.trim()} />
            </span>
          </button>
        </div>

        <nav className={`${styles.nav} ${mobileMenuOpen ? styles.navOpen : ''}`.trim()}>
          <Link
            className={`${styles.navLink} ${pathname === '/doctor' ? styles.navLinkActive : ''}`.trim()}
            href="/doctor"
          >
            Dashboard
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/doctor/work-queue') ? styles.navLinkActive : ''
            }`.trim()}
            href="/doctor/work-queue"
          >
            Work queue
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
        </nav>
        <div className={`${styles.meta} ${mobileMenuOpen ? styles.metaOpen : ''}`.trim()}>
          <GlobalSignOutButton
            className={styles.accountButton}
            redirectTo="/auth?type=doctor"
          />
        </div>
      </div>
    </header>
  );
}
