'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import styles from '@/src/features/patient/components/PatientPortalHeader.module.css';

type NavItem = {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: '/patient',
    label: 'Dashboard',
    isActive: (pathname) => pathname === '/patient',
  },
  {
    href: '/patient/reports',
    label: 'Reports',
    isActive: (pathname) =>
      pathname.startsWith('/patient/reports') || pathname.startsWith('/patient/report'),
  },
  {
    href: '/patient/chats',
    label: 'Chats',
    isActive: (pathname) =>
      pathname.startsWith('/patient/chats') || pathname.startsWith('/chat'),
  },
  {
    href: '/patient/activity',
    label: 'Activity',
    isActive: (pathname) => pathname.startsWith('/patient/activity'),
  },
  {
    href: '/patient/doctors',
    label: 'Doctors',
    isActive: (pathname) => pathname.startsWith('/patient/doctors'),
  },
  {
    href: '/patient/profile',
    label: 'Profile',
    isActive: (pathname) => pathname.startsWith('/patient/profile'),
  },
  {
    href: '/saheli-session',
    label: 'Check-in',
    isActive: (pathname) => pathname.startsWith('/saheli-session'),
  },
];

export default function PatientPortalHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (!pathname || pathname.startsWith('/patient/auth') || pathname.startsWith('/patient/onboarding')) {
    return null;
  }

  return (
    <header className={styles.shell}>
      <div className={styles.inner}>
        <div className={styles.topRow}>
          <div className={styles.brandBlock}>
            <Link className={styles.brand} scroll href="/patient">
              SheHealy
            </Link>
            <p className={styles.caption}>Patient portal navigation</p>
          </div>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close patient navigation menu' : 'Open patient navigation menu'}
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

        <nav
          className={`${styles.nav} ${mobileMenuOpen ? styles.navOpen : ''}`.trim()}
          aria-label="Patient portal sections"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              className={`${styles.navLink} ${
                item.isActive(pathname) ? styles.navLinkActive : ''
              }`.trim()}
              scroll
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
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
