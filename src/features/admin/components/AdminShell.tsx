'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import GlobalSignOutButton from '@/src/shared/components/GlobalSignOutButton';
import {
  adminPrimaryNavItems,
  adminUtilityNavItems,
  type AdminNavItem,
} from '@/src/features/admin/lib/adminNav';
import styles from '@/src/features/admin/components/AdminShell.module.css';

function isActive(pathname: string, href: string): boolean {
  if (href === '/admin') {
    return pathname === '/admin';
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavIcon({ icon }: Pick<AdminNavItem, 'icon'>) {
  switch (icon) {
    case 'overview':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="11" y="2" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2" y="11" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="11" y="11" width="5" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'doctors':
    case 'team':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4 15c.5-2.5 2.3-4 5-4s4.5 1.5 5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'patients':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="2.25" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12.5" cy="7.5" r="1.75" stroke="currentColor" strokeWidth="1.5" />
          <path d="M2.5 15c.4-2.2 1.9-3.5 4.2-3.5 2.4 0 3.9 1.3 4.3 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10 15c.2-1.5 1.2-2.5 2.8-2.5 1.5 0 2.5.9 2.7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'appointments':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2.5" y="3.5" width="13" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.5 2v3M12.5 2v3M2.5 7h13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'email':
    case 'notifications':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M3 5.5 9 10l6-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="2.5" y="4" width="13" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'cases':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="3" y="2.5" width="12" height="13" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6 6h6M6 9h6M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'settings':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9 2.5v2M9 13.5v2M15.5 9h-2M4.5 9h-2M13.6 4.4l-1.4 1.4M5.8 12.2l-1.4 1.4M13.6 13.6l-1.4-1.4M5.8 5.8 4.4 4.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'help':
      return (
        <svg className={styles.navIcon} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.4 7.1a1.9 1.9 0 1 1 3.1 1.5c-.9.7-1.5 1.1-1.5 2.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9" cy="13.2" r=".8" fill="currentColor" />
        </svg>
      );
    default:
      return null;
  }
}

function NavLink({ item, pathname }: { item: AdminNavItem; pathname: string }) {
  return (
    <Link
      href={item.href}
      className={`${styles.navLink} ${isActive(pathname, item.href) ? styles.navLinkActive : ''}`.trim()}
    >
      <AdminNavIcon icon={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (!pathname || !pathname.startsWith('/admin')) {
    return <>{children}</>;
  }

  return (
    <div className={styles.shell}>
      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close admin navigation"
          className={styles.overlay}
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <div className={styles.desktopSignOut}>
        <GlobalSignOutButton className={styles.floatingSignOutButton} redirectTo="/auth" />
      </div>

      <aside className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ''}`.trim()}>
        <div className={styles.brandBlock}>
          <Link className={styles.brand} href="/admin">
            <span className={styles.brandMark} />
            <span>SheHealy Admin</span>
          </Link>
          <p className={styles.caption}>Operations workspace</p>
        </div>

        <section className={styles.navSection}>
          <p className={styles.navLabel}>Workspace</p>
          <div className={styles.navList}>
            {adminPrimaryNavItems.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        </section>

        <div className={styles.utilityBlock}>
          <div className={styles.profileCard}>
            <p className={styles.profileName}>Admin console</p>
            <p className={styles.profileRole}>Manage care operations, queues, and delivery.</p>
          </div>

          <section className={styles.navSection}>
            <div className={styles.navList}>
              {adminUtilityNavItems.map((item) => (
                <Link key={item.href} href={item.href} className={styles.utilityLink}>
                  <AdminNavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </section>

          <div className={styles.mobileOnlySignOut}>
            <GlobalSignOutButton className={styles.signOutButton} redirectTo="/auth" />
          </div>
        </div>
      </aside>

      <div className={styles.content}>
        <div className={styles.mobileBar}>
          <Link className={styles.brand} href="/admin">
            <span className={styles.brandMark} />
            <span>SheHealy Admin</span>
          </Link>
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
        <div className={styles.contentInner}>{children}</div>
      </div>
    </div>
  );
}
