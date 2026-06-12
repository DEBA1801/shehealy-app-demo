import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import HealerBookingCard from '@/src/features/healie/components/HealerBookingCard';
import styles from '@/src/features/healie/components/HealerProfilePage.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import { getHealerById, listHealers } from '@/src/shared/lib/healers';

type HealerProfilePageProps = {
  healerId: string;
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

function RelatedHealersFallback() {
  return (
    <article className={styles.sectionCard}>
      <p className={styles.sectionKicker}>Explore More</p>
      <h2 className={styles.sectionTitle}>Other healers to consider</h2>
      <p className={styles.longBody}>Loading more healers...</p>
    </article>
  );
}

async function RelatedHealersCard({
  currentHealerId,
  currentHealerUserId,
}: {
  currentHealerId: string;
  currentHealerUserId: string;
}) {
  const healers = await listHealers();
  const relatedHealers = healers
    .filter(
      (entry) => entry.id !== currentHealerId && entry.userId !== currentHealerUserId
    )
    .slice(0, 3);

  return (
    <article className={styles.sectionCard}>
      <p className={styles.sectionKicker}>Explore More</p>
      <h2 className={styles.sectionTitle}>Other healers to consider</h2>
      <div className={styles.relatedStack}>
        {relatedHealers.map((entry) => (
          <Link
            key={entry.id}
            scroll
            href={`/healie/healers/${entry.id}`}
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

export default async function HealerProfilePage({
  healerId,
  initialSelectedSlotId,
}: HealerProfilePageProps) {
  const healer = await getHealerById(healerId);

  if (!healer) {
    notFound();
  }

  return (
    <main className={styles.shell}>
      <div className={styles.layout}>
        <section className={styles.hero}>
          <div className={styles.heroIdentity}>
            <ProfilePhoto
              src={healer.photoUrl}
              alt={`${healer.name} profile photo`}
              size="xl"
            />
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Healer Profile</p>
              <h1 className={styles.title}>{healer.name}</h1>
              <p className={styles.role}>
                {healer.title} • {healer.experienceYears} years • {healer.city}
              </p>
              <p className={styles.body}>{healer.bio}</p>
            </div>
          </div>

          <div className={styles.heroActions}>
            <Link className={styles.primaryAction} href="/healie/healers">
              Back to healers
            </Link>
            <button className={styles.secondaryAction} type="button" disabled>
              Booking below
            </button>
          </div>
        </section>

        <section className={styles.metaGrid}>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Specialization</p>
            <p className={styles.metaValue}>{healer.specialization}</p>
          </article>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Next available</p>
            <p className={styles.metaValue}>{healer.nextAvailable}</p>
          </article>
          <article className={styles.metaCard}>
            <p className={styles.metaLabel}>Consultation modes</p>
            <p className={styles.metaValue}>
              {healer.consultationModes.map(formatModeLabel).join(', ')}
            </p>
          </article>
        </section>

        <section className={styles.contentGrid}>
          <div className={styles.mainColumn}>
            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Credentials</p>
              <h2 className={styles.sectionTitle}>Training and practice background</h2>
              <div className={styles.listStack}>
                {healer.credentials.map((credential) => (
                  <div key={credential} className={styles.listItem}>
                    <span className={styles.listDot} />
                    <p className={styles.listText}>{credential}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Education</p>
              <h2 className={styles.sectionTitle}>Qualifications & Academic Background</h2>
              <div className={styles.listStack} style={{ marginTop: '16px' }}>
                {(healer.education ?? []).length > 0 ? (
                  (healer.education ?? []).map((entry, index) => (
                    <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '12px 0', borderBottom: index < healer.education.length - 1 ? '1px solid var(--color-shehealy-line-light, #f1f5f9)' : 'none', width: '100%' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-shehealy-ink, #0f172a)' }}>
                          {entry.degree}
                        </span>
                        <span style={{ fontSize: '0.85rem', color: 'var(--color-shehealy-muted, #64748b)' }}>
                          {entry.school_college}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-shehealy-ink, #0f172a)', whiteSpace: 'nowrap' }}>
                        Class of {entry.passing_year}
                      </span>
                    </div>
                  ))
                ) : (
                  <p style={{ margin: 0, color: 'var(--color-shehealy-muted)', fontSize: '0.88rem' }}>
                    No educational qualifications listed.
                  </p>
                )}
              </div>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Care Style</p>
              <h2 className={styles.sectionTitle}>How this healer usually works</h2>
              <div className={styles.tagRow}>
                {healer.careStyle.map((style) => (
                  <span key={style} className={styles.tag}>
                    {style}
                  </span>
                ))}
              </div>
              <p className={styles.longBody}>{healer.sessionOverview}</p>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Best Fit</p>
              <h2 className={styles.sectionTitle}>This profile may be right when...</h2>
              <div className={styles.listStack}>
                {healer.idealFor.map((item) => (
                  <div key={item} className={styles.listItem}>
                    <span className={styles.listDot} />
                    <p className={styles.listText}>{item}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>

          <aside className={styles.sideColumn}>
            <HealerBookingCard
              healer={healer}
              initialSelectedSlotId={initialSelectedSlotId}
            />

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Focus Areas</p>
              <h2 className={styles.sectionTitle}>What they commonly support</h2>
              <div className={styles.tagRow}>
                {healer.focusAreas.map((focus) => (
                  <span key={focus} className={styles.tag}>
                    {focus}
                  </span>
                ))}
              </div>
            </article>

            <article className={styles.sectionCard}>
              <p className={styles.sectionKicker}>Languages</p>
              <h2 className={styles.sectionTitle}>Comfort and accessibility</h2>
              <p className={styles.longBody}>{healer.languages.join(', ')}</p>
            </article>

            <Suspense fallback={<RelatedHealersFallback />}>
              <RelatedHealersCard
                currentHealerId={healer.id}
                currentHealerUserId={healer.userId}
              />
            </Suspense>
          </aside>
        </section>
      </div>
    </main>
  );
}
