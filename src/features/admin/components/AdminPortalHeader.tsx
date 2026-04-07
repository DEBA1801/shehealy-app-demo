'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import styles from '@/src/features/admin/components/AdminPortalHeader.module.css';

export default function AdminPortalHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (!pathname || !pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div className={styles.topRow}>
          <div className={styles.brandBlock}>
            <Link className={styles.brand} href="/admin">
              SheHealy Admin
            </Link>
            <p className={styles.caption}>Ops console</p>
          </div>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close admin navigation menu' : 'Open admin navigation menu'}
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
            className={`${styles.navLink} ${pathname === '/admin' ? styles.navLinkActive : ''}`.trim()}
            href="/admin"
          >
            Overview
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/admin/doctors') ? styles.navLinkActive : ''
            }`.trim()}
            href="/admin/doctors"
          >
            Doctors
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/admin/patients') ? styles.navLinkActive : ''
            }`.trim()}
            href="/admin/patients"
          >
            Patients
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/admin/appointments') ? styles.navLinkActive : ''
            }`.trim()}
            href="/admin/appointments"
          >
            Appointments
          </Link>
          <Link
            className={`${styles.navLink} ${
              pathname.startsWith('/admin/email') ? styles.navLinkActive : ''
            }`.trim()}
            href="/admin/email"
          >
            Email
          </Link>
        </nav>
        <div className={`${styles.meta} ${mobileMenuOpen ? styles.metaOpen : ''}`.trim()}>
          <GlobalSignOutButton
            className={styles.accountButton}
            redirectTo="/auth"
          />
        </div>
      </div>
    </header>
  );
}
