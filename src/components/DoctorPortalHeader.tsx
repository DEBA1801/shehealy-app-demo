'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import GlobalSignOutButton from '@/src/components/GlobalSignOutButton';
import ProfilePhoto from '@/src/components/ProfilePhoto';
import styles from '@/src/components/DoctorPortalHeader.module.css';
import { supabase } from '@/lib/supabase';

type DoctorHeaderState = {
  fullName: string | null;
  photoUrl: string | null;
};

export default function DoctorPortalHeader() {
  const pathname = usePathname();
  const [account, setAccount] = useState<DoctorHeaderState>({
    fullName: null,
    photoUrl: null,
  });
  const hidden =
    !pathname ||
    pathname.startsWith('/doctor/auth') ||
    pathname.startsWith('/doctor/onboarding') ||
    pathname.startsWith('/admin');

  useEffect(() => {
    if (hidden) {
      return;
    }

    let active = true;

    async function loadDoctorHeader() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          return;
        }

        const response = await fetch('/api/doctor/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        const data = (await response.json()) as
          | {
              authenticated: true;
              user: {
                full_name: string | null;
              };
              profile: {
                photo_url: string | null;
              } | null;
            }
          | {
              authenticated: false;
            };

        if (!active || !response.ok || !data.authenticated) {
          return;
        }

        setAccount({
          fullName: data.user.full_name,
          photoUrl: data.profile?.photo_url ?? null,
        });
      } catch {
        if (!active) {
          return;
        }

        setAccount({
          fullName: null,
          photoUrl: null,
        });
      }
    }

    void loadDoctorHeader();

    return () => {
      active = false;
    };
  }, [hidden]);

  if (hidden) {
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
          <Link className={styles.accountLink} href="/doctor">
            <ProfilePhoto
              src={account.photoUrl}
              alt={account.fullName ? `${account.fullName} account photo` : 'Doctor account photo'}
              size="sm"
            />
            <span className={styles.accountCopy}>
              <span className={styles.accountLabel}>Account</span>
              <span className={styles.accountName}>
                {account.fullName?.trim() || 'Doctor dashboard'}
              </span>
            </span>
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
