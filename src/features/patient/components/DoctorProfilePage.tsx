import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import DoctorBookingCard from '@/src/features/patient/components/DoctorBookingCard';
import styles from '@/src/features/patient/components/DoctorProfilePage.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import { getDoctorById, listDoctors } from '@/src/shared/lib/doctors';

type DoctorProfilePageProps = {
  doctorId: string;
  initialSelectedSlotId?: string;
};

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

function RelatedDoctorsFallback() {
  return (
    <article className={styles.sectionCard}>
      <p className={styles.sectionKicker}>Explore More</p>
      <h2 className={styles.sectionTitle}>Other doctors to consider</h2>
      <p className={styles.longBody}>Loading more doctors...</p>
    </article>
  );
}

async function RelatedDoctorsCard({
  currentDoctorId,
  currentDoctorUserId,
}: {
  currentDoctorId: string;
  currentDoctorUserId: string;
}) {
  const doctors = await listDoctors();
  const relatedDoctors = doctors
    .filter(
      (entry) => entry.id !== currentDoctorId && entry.userId !== currentDoctorUserId
    )
    .slice(0, 3);

  return (
    <article className={styles.sectionCard}>
      <p className={styles.sectionKicker}>Explore More</p>
      <h2 className={styles.sectionTitle}>Other doctors to consider</h2>
      <div className={styles.relatedStack}>
        {relatedDoctors.map((entry) => (
          <Link
            key={entry.id}
            scroll
            href={`/patient/doctors/${entry.id}`}
            className={styles.relatedCard}
          >
            <p className={styles.relatedName}>{entry.name}</p>
            <p className={styles.relatedMeta}>{entry.specialization}</p>
          </Link>
        ))}
      </div>
    </article>
  );
}

export default async function DoctorProfilePage({
  doctorId,
  initialSelectedSlotId,
}: DoctorProfilePageProps) {
  const doctor = await getDoctorById(doctorId);

  if (!doctor) {
    notFound();
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroIdentity}>
            <ProfilePhoto
              src={doctor.photoUrl}
              alt={`${doctor.name} profile photo`}
              size="xl"
            />
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Doctor Profile</p>
              <h1 className={styles.title}>{doctor.name}</h1>
              <p className={styles.role}>
                {doctor.title} • {doctor.experienceYears} years • {doctor.city}
              </p>
              <p className={styles.body}>{doctor.bio}</p>
            </div>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/patient/doctors">
              Back to doctors
            </Link>
            <button className={styles.secondaryAction} type="button" disabled>
              Booking below
            </button>
          </div>
        </section>

        <section className={styles.metaGrid}>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Specialization</p>
            <p className={styles.metaValue}>{doctor.specialization}</p>
          </article>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Next available</p>
            <p className={styles.metaValue}>{doctor.nextAvailable}</p>
          </article>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Consultation modes</p>
            <p className={styles.metaValue}>
              {doctor.consultationModes.map(formatModeLabel).join(', ')}
            </p>
          </article>
        </section>

        <section className={styles.contentGrid}>
          <div className={styles.mainColumn}>
            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Credentials</p>
              <h2 className={styles.sectionTitle}>Training and practice background</h2>
              <div className={styles.listStack}>
                {doctor.credentials.map((credential) => (
                  <div key={credential} className={styles.listItem}>
                    <span className={styles.listDot} />
                    <p className={styles.listText}>{credential}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Care Style</p>
              <h2 className={styles.sectionTitle}>How this doctor usually works</h2>
              <div className={styles.tagRow}>
                {doctor.careStyle.map((style) => (
                  <span key={style} className={styles.tag}>
                    {style}
                  </span>
                ))}
              </div>
              <p className={styles.longBody}>{doctor.sessionOverview}</p>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Best Fit</p>
              <h2 className={styles.sectionTitle}>This profile may be right when...</h2>
              <div className={styles.listStack}>
                {doctor.idealFor.map((item) => (
                  <div key={item} className={styles.listItem}>
                    <span className={styles.listDot} />
                    <p className={styles.listText}>{item}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>

          <aside className={styles.sideColumn}>
            <DoctorBookingCard
              doctor={doctor}
              initialSelectedSlotId={initialSelectedSlotId}
            />

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Focus Areas</p>
              <h2 className={styles.sectionTitle}>What they commonly support</h2>
              <div className={styles.tagRow}>
                {doctor.focusAreas.map((focus) => (
                  <span key={focus} className={styles.tag}>
                    {focus}
                  </span>
                ))}
              </div>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Languages</p>
              <h2 className={styles.sectionTitle}>Comfort and accessibility</h2>
              <p className={styles.longBody}>{doctor.languages.join(', ')}</p>
            </article>

            <Suspense fallback={<RelatedDoctorsFallback />}>
              <RelatedDoctorsCard
                currentDoctorId={doctor.id}
                currentDoctorUserId={doctor.userId}
              />
            </Suspense>
          </aside>
        </section>
      </div>
    </main>
  );
}
