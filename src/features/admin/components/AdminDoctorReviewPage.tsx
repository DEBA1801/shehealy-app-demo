'use client';

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';

type AdminDoctorRecord = {
  user_id: string;
  full_name: string;
  slug: string;
  license_number: string;
  years_experience: number;
  verification_status: 'pending' | 'verified' | 'rejected';
  is_accepting_patients: boolean;
  terminated: boolean;
  fee_amount: number | null;
  fee_currency: string | null;
};

type AdminDoctorsResponse =
  | { doctors: AdminDoctorRecord[] }
  | { success: true }
  | { error: string };

export default function AdminDoctorReviewPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [doctors, setDoctors] = useState<AdminDoctorRecord[]>([]);
  const [actioningDoctorId, setActioningDoctorId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = '/auth?next=%2Fadmin%2Fdoctors';
          return;
        }

        const response = await fetch('/api/admin/doctors', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as AdminDoctorsResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !('doctors' in data)) {
          throw new Error('error' in data ? data.error : 'Failed to load doctor review.');
        }

        setDoctors(data.doctors);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading doctor review.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDoctors();

    return () => {
      active = false;
    };
  }, []);

  async function updateVerification(
    doctorUserId: string,
    verificationStatus: 'verified' | 'rejected'
  ) {
    setError(null);
    setActioningDoctorId(doctorUserId);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/auth?next=%2Fadmin%2Fdoctors';
        return;
      }

      const response = await fetch('/api/admin/doctors', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          verification_status: verificationStatus,
        }),
      });

      const data = (await response.json()) as AdminDoctorsResponse;

      if (!response.ok || ('error' in data && data.error)) {
        throw new Error('error' in data ? data.error : 'Failed to update doctor review.');
      }

      setDoctors((current) =>
        current.map((entry) =>
          entry.user_id === doctorUserId
            ? { ...entry, verification_status: verificationStatus }
            : entry
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while updating doctor review.'
      );
    } finally {
      setActioningDoctorId(null);
    }
  }

  async function terminateDoctor(doctorUserId: string) {
    setError(null);
    setActioningDoctorId(doctorUserId);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/auth?next=%2Fadmin%2Fdoctors';
        return;
      }

      const response = await fetch('/api/admin/doctors', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          action: 'terminate',
        }),
      });

      const data = (await response.json()) as AdminDoctorsResponse;

      if (!response.ok || ('error' in data && data.error)) {
        throw new Error('error' in data ? data.error : 'Failed to terminate doctor.');
      }

      setDoctors((current) =>
        current.map((entry) =>
          entry.user_id === doctorUserId
            ? {
                ...entry,
                is_accepting_patients: false,
                terminated: true,
              }
            : entry
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while terminating doctor access.'
      );
    } finally {
      setActioningDoctorId(null);
    }
  }

  async function restoreDoctor(doctorUserId: string) {
    setError(null);
    setActioningDoctorId(doctorUserId);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/auth?next=%2Fadmin%2Fdoctors';
        return;
      }

      const response = await fetch('/api/admin/doctors', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          doctor_user_id: doctorUserId,
          action: 'restore',
        }),
      });

      const data = (await response.json()) as AdminDoctorsResponse;

      if (!response.ok || ('error' in data && data.error)) {
        throw new Error('error' in data ? data.error : 'Failed to re-enable doctor.');
      }

      setDoctors((current) =>
        current.map((entry) =>
          entry.user_id === doctorUserId
            ? {
                ...entry,
                is_accepting_patients: true,
                terminated: false,
              }
            : entry
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while re-enabling doctor access.'
      );
    } finally {
      setActioningDoctorId(null);
    }
  }

  function renderActionBlock(doctor: AdminDoctorRecord) {
    const isBusy = actioningDoctorId === doctor.user_id;

    if (doctor.terminated) {
      return (
        <div className={styles.inlineActions}>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => void restoreDoctor(doctor.user_id)}
            disabled={isBusy}
          >
            {isBusy ? 'Saving...' : 'Restore doctor access'}
          </button>
        </div>
      );
    }

    if (doctor.verification_status === 'pending') {
      return (
        <div className={styles.inlineActions}>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => void updateVerification(doctor.user_id, 'verified')}
            disabled={isBusy}
          >
            {isBusy ? 'Saving...' : 'Verify'}
          </button>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => void updateVerification(doctor.user_id, 'rejected')}
            disabled={isBusy}
          >
            {isBusy ? 'Saving...' : 'Reject'}
          </button>
        </div>
      );
    }

    return (
      <div className={styles.inlineActions}>
        <button
          className={styles.secondaryButton}
          type="button"
          onClick={() => void terminateDoctor(doctor.user_id)}
          disabled={isBusy}
        >
          {isBusy ? 'Saving...' : 'Terminate doctor'}
        </button>
      </div>
    );
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Admin</p>
            <h1 className={styles.title}>Doctor verification review</h1>
            <p className={styles.body}>
              Review pending doctor listings, approve or reject them, and terminate
              reviewed doctors if needed later.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading review queue</h2>
            <p className={styles.sectionBody}>Pulling together doctor profiles for review.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Admin issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <section className={styles.panel}>
            <div className={styles.stack}>
              {doctors.map((doctor) => (
                <article key={doctor.user_id} className={styles.itemCard}>
                  <div className={styles.itemTop}>
                    <div>
                      <h3 className={styles.itemTitle}>{doctor.full_name}</h3>
                      <p className={styles.itemMeta}>
                        {doctor.license_number} • {doctor.years_experience} years •{' '}
                        {doctor.terminated ? 'terminated' : doctor.verification_status}
                      </p>
                    </div>
                  </div>
                  <p className={styles.itemBody}>
                    Accepting patients: {doctor.is_accepting_patients ? 'Yes' : 'No'} • Fee:{' '}
                    {doctor.fee_amount && doctor.fee_currency
                      ? `${doctor.fee_currency} ${doctor.fee_amount}`
                      : 'Not listed'}
                  </p>
                  {renderActionBlock(doctor)}
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
