'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/src/features/doctor/components/DoctorPortalPage.module.css';
import type { DoctorAssignedPatient } from '@/src/features/doctor/lib/doctorPortal';

type DoctorPatientsResponse = { patients: DoctorAssignedPatient[] } | { error: string };

function formatDateTime(dateString: string | null): string {
  if (!dateString) {
    return 'Not available';
  }

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function DoctorPatientsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [patients, setPatients] = useState<DoctorAssignedPatient[]>([]);

  useEffect(() => {
    let active = true;

    async function loadPatients() {
      setLoading(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          window.location.href = '/auth?type=doctor&next=%2Fdoctor%2Fpatients';
          return;
        }

        const response = await fetch('/api/doctor/patients', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });

        const data = (await response.json()) as DoctorPatientsResponse;

        if (!active) {
          return;
        }

        if (!response.ok || !('patients' in data)) {
          throw new Error('error' in data ? data.error : 'Failed to load assigned patients.');
        }

        setPatients(data.patients);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading patients.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadPatients();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Patients</p>
            <h1 className={styles.title}>Assigned patient list</h1>
            <p className={styles.body}>
              Review patients who have booked with you, their latest consultation
              status, and the latest assessment summary available in SheHealy.
            </p>
          </div>
        </section>

        {loading ? (
          <section className={styles.infoCard}>
            <h2 className={styles.sectionTitle}>Loading patients</h2>
            <p className={styles.sectionBody}>Pulling together your assigned patients.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className={`${styles.infoCard} ${styles.errorCard}`}>
            <h2 className={styles.sectionTitle}>Patients issue</h2>
            <p className={styles.sectionBody}>{error}</p>
          </section>
        ) : null}

        {!loading && !error ? (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.kicker}>Care list</p>
                <h2 className={styles.sectionTitle}>Current assigned patients</h2>
              </div>
            </div>

            <div className={styles.stack}>
              {patients.length > 0 ? (
                patients.map((patient) => (
                  <article key={patient.patient_user_id} className={styles.itemCard}>
                    <div className={styles.itemTop}>
                      <div>
                        <h3 className={styles.itemTitle}>{patient.patient_name}</h3>
                        <p className={styles.itemMeta}>
                          {patient.patient_email ?? 'Email unavailable'} • Latest consultation{' '}
                          {patient.latest_appointment.status}
                        </p>
                      </div>
                    </div>
                    <p className={styles.itemBody}>
                      {patient.latest_assessment_summary ??
                        'No completed assessment summary is available yet for this patient.'}
                    </p>
                    <p className={styles.itemMeta}>
                      Latest assessment activity: {formatDateTime(patient.latest_assessment_at)}
                    </p>
                    <div className={styles.inlineActions}>
                      <Link
                        className={styles.inlineLink}
                        scroll
                        href={`/doctor/consultations/${patient.latest_appointment.id}`}
                      >
                        Open consultation
                      </Link>
                    </div>
                  </article>
                ))
              ) : (
                <article className={styles.itemCard}>
                  <p className={styles.itemTitle}>No patients assigned yet</p>
                  <p className={styles.itemBody}>
                    Once patients book consultations with you, they will appear here.
                  </p>
                </article>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
