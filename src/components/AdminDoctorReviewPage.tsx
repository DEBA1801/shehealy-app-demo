'use client';

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/components/DoctorPortalPage.module.css';

type AdminDoctorRecord = {
  user_id: string;
  full_name: string;
  slug: string;
  license_number: string;
  years_experience: number;
  verification_status: 'pending' | 'verified' | 'rejected';
  is_accepting_patients: boolean;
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
          window.location.href = '/patient/auth?next=/admin/doctors';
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
    verificationStatus: 'pending' | 'verified' | 'rejected'
  ) {
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        window.location.href = '/patient/auth?next=/admin/doctors';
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
    }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Admin</p>
            <h1 className={styles.title}>Doctor verification review</h1>
            <p className={styles.body}>
              Review new doctor listings and move them between pending, verified, and
              rejected states.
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
                        {doctor.license_number} • {doctor.years_experience} years • {doctor.verification_status}
                      </p>
                    </div>
                  </div>
                  <p className={styles.itemBody}>
                    Accepting patients: {doctor.is_accepting_patients ? 'Yes' : 'No'} • Fee:{' '}
                    {doctor.fee_amount && doctor.fee_currency
                      ? `${doctor.fee_currency} ${doctor.fee_amount}`
                      : 'Not listed'}
                  </p>
                  <div className={styles.inlineActions}>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateVerification(doctor.user_id, 'pending')}>
                      Mark pending
                    </button>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateVerification(doctor.user_id, 'verified')}>
                      Verify
                    </button>
                    <button className={styles.secondaryButton} type="button" onClick={() => void updateVerification(doctor.user_id, 'rejected')}>
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
