import Link from 'next/link';

import styles from '@/src/features/patient/components/DoctorListingPage.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import { listDoctors } from '@/src/shared/lib/doctors';

function formatModeLabel(mode: string): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

export default async function DoctorListingPage() {
  const doctors = await listDoctors();

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Doctor Listing</p>
            <h1 className={styles.title}>Find the right SheHealy doctor for what you need next</h1>
            <p className={styles.body}>
              Browse doctors by support style, focus area, and availability. Booking
              is the next step after this listing, so this page is designed to help
              patients understand who may be the best fit.
            </p>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/patient">
              Back to portal
            </Link>
            <Link className={styles.secondaryAction} href="/saheli-session">
              Start new assessment
            </Link>
          </div>
        </section>

        <section className={styles.summaryRow}>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Doctors listed</p>
            <p className={styles.summaryValue}>{doctors.length}</p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Supports</p>
            <p className={styles.summaryValue}>Anxiety, burnout, postpartum, distress</p>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Consultation modes</p>
            <p className={styles.summaryValue}>Video and voice</p>
          </div>
        </section>

        <section className={styles.grid}>
          {doctors.map((doctor) => (
            <article key={doctor.id} className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.identity}>
                  <ProfilePhoto
                    src={doctor.photoUrl}
                    alt={`${doctor.name} profile photo`}
                    size="md"
                  />
                  <div>
                    <p className={styles.city}>{doctor.city}</p>
                    <h2 className={styles.name}>{doctor.name}</h2>
                    <p className={styles.role}>
                      {doctor.title} • {doctor.experienceYears} years
                    </p>
                  </div>
                </div>
                <span className={styles.availabilityPill}>{doctor.availabilityLabel}</span>
              </div>

              <p className={styles.specialization}>{doctor.specialization}</p>
              <p className={styles.bio}>{doctor.bio}</p>

              <div className={styles.metaStack}>
                <div className={styles.metaBlock}>
                  <p className={styles.metaLabel}>Focus areas</p>
                  <div className={styles.tagRow}>
                    {doctor.focusAreas.map((focus) => (
                      <span key={focus} className={styles.tag}>
                        {focus}
                      </span>
                    ))}
                  </div>
                </div>

                <div className={styles.metaBlock}>
                  <p className={styles.metaLabel}>Languages</p>
                  <p className={styles.metaValue}>{doctor.languages.join(', ')}</p>
                </div>

                <div className={styles.metaBlock}>
                  <p className={styles.metaLabel}>Consultation modes</p>
                  <p className={styles.metaValue}>
                    {doctor.consultationModes.map(formatModeLabel).join(', ')}
                  </p>
                </div>

                <div className={styles.metaBlock}>
                  <p className={styles.metaLabel}>Next available</p>
                  <p className={styles.metaValue}>{doctor.nextAvailable}</p>
                </div>
              </div>

              <div className={styles.actions}>
                <Link
                  className={styles.primaryButton}
                  scroll
                  href={`/patient/doctors/${doctor.id}`}
                >
                  View profile
                </Link>
                <span className={styles.helperText}>
                  Open the profile to choose a live slot and book the consultation.
                </span>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
