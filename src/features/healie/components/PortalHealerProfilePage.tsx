import { notFound } from 'next/navigation';
import { Brain, Award, Leaf, GraduationCap, ChevronRight, MapPin, Calendar, Clock, CreditCard, User } from 'lucide-react';
import Link from 'next/link';

import { getHealerRecurringAvailabilityRule } from '@/src/shared/lib/healerRecurringAvailabilityCore';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import HealerBookingCard from '@/src/features/healie/components/HealerBookingCard';
import ReviewCarousel from '@/src/features/healie/components/ReviewCarousel';
import { getHealerById } from '@/src/shared/lib/healers';
import styles from './PortalHealerProfilePage.module.css';

/* Re-use the availability detail extraction logic from the existing profile page */
function getAvailabilityDetails(healer: any, rule: any) {
  const modes = healer.consultationModes || [];
  let location = 'Online';
  if (modes.includes('in_person')) {
    location = modes.length > 1 ? 'Hybrid' : 'In-Clinic';
  }

  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let daysStr = '';
  if (rule?.weekdays && rule.weekdays.length > 0) {
    const sortedWeekdays = [...rule.weekdays].sort((a: number, b: number) => {
      const valA = a === 0 ? 7 : a;
      const valB = b === 0 ? 7 : b;
      return valA - valB;
    });
    const isAllWeek = sortedWeekdays.length === 7;
    const isMonFri =
      sortedWeekdays.length === 5 &&
      !sortedWeekdays.includes(0) &&
      !sortedWeekdays.includes(6);
    if (isAllWeek) {
      daysStr = 'Mon - Sun';
    } else if (isMonFri) {
      daysStr = 'Mon - Fri';
    } else {
      daysStr = sortedWeekdays.map((d: number) => weekdayNames[d]).join(', ');
    }
  } else if (healer.slots && healer.slots.length > 0) {
    const uniqueDays = new Set<number>();
    for (const slot of healer.slots) {
      if (slot.startsAt) {
        const date = new Date(slot.startsAt);
        if (!isNaN(date.getTime())) {
          uniqueDays.add(date.getDay());
        }
      }
    }
    if (uniqueDays.size > 0) {
      const sortedUnique = Array.from(uniqueDays).sort((a, b) => {
        const valA = a === 0 ? 7 : a;
        const valB = b === 0 ? 7 : b;
        return valA - valB;
      });
      daysStr = sortedUnique.map((d) => weekdayNames[d]).join(', ');
    } else {
      daysStr = 'Mon - Fri';
    }
  } else {
    daysStr = 'Mon - Fri';
  }

  let timeStr = 'By Appointment';
  if (rule?.start_time && rule?.end_time) {
    const formatTimePart = (t: string) => {
      const parts = t.split(':');
      if (parts.length >= 2) {
        return `${parts[0]}:${parts[1]}`;
      }
      return t;
    };
    timeStr = `${formatTimePart(rule.start_time)} - ${formatTimePart(rule.end_time)}`;
  } else if (healer.slots && healer.slots.length > 0) {
    let minHour = 24;
    let maxHour = 0;
    for (const slot of healer.slots) {
      if (slot.startsAt) {
        const date = new Date(slot.startsAt);
        if (!isNaN(date.getTime())) {
          const hour = date.getHours();
          if (hour < minHour) minHour = hour;
          if (hour > maxHour) maxHour = hour;
        }
      }
    }
    if (maxHour > minHour) {
      const formatHour = (h: number) => `${String(h).padStart(2, '0')}:00`;
      timeStr = `${formatHour(minHour)} - ${formatHour(maxHour + 1)}`;
    } else {
      timeStr = '10:00 - 18:00';
    }
  } else {
    timeStr = '10:00 - 18:00';
  }

  const currencySymbol =
    healer.feeCurrency === 'INR' || !healer.feeCurrency ? '₹' : '$';
  const feeStr =
    healer.feeAmount !== null ? `${currencySymbol}${healer.feeAmount}` : 'Free';

  return { location, daysStr, timeStr, feeStr };
}

type PortalHealerProfilePageProps = {
  healerId: string;
  initialSelectedSlotId?: string;
  autoOpenBooking?: boolean;
};

export default async function PortalHealerProfilePage({
  healerId,
  initialSelectedSlotId,
  autoOpenBooking,
}: PortalHealerProfilePageProps) {
  const healer = await getHealerById(healerId);

  if (!healer) {
    notFound();
  }

  const rule = await getHealerRecurringAvailabilityRule(healer.userId);
  const { location, daysStr, timeStr, feeStr } = getAvailabilityDetails(
    healer,
    rule,
  );

  return (
    <main className={styles.shell}>
      {/* Breadcrumb */}
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/healie/healers" className={styles.breadcrumbLink}>
          Healers
        </Link>
        <ChevronRight className={styles.breadcrumbSep} size={12} />
        <span className={styles.breadcrumbCurrent}>{healer.name}</span>
      </nav>

      {/* Two-Column Layout */}
      <div className={styles.twoCol}>
        {/* Left: Main Content */}
        <div className={styles.mainCol}>
          {/* Profile Header Card */}
          <section className={styles.profileHeader}>
            <ProfilePhoto
              src={healer.photoUrl}
              alt={`${healer.name} profile photo`}
              size="xl"
              className={styles.profileImg}
            />
            <div className={styles.headerInfo}>
              <h1 className={styles.name}>{healer.name}</h1>
              {healer.specialization ? (
                <p className={styles.specializationText}>
                  {healer.specialization}
                </p>
              ) : null}

              <div className={styles.metaRow}>
                <div className={styles.metaItem}>
                  <Brain className={styles.metaIcon} size={16} />
                  <span>{healer.title}</span>
                </div>
                <div className={styles.metaItem}>
                  <Award className={styles.metaIcon} size={16} />
                  <span>
                    {healer.experienceYears === 0
                      ? 'New Healer'
                      : `${healer.experienceYears}+ years experience`}
                  </span>
                </div>
              </div>

              <div className={styles.languagesLine}>
                <span className={styles.languagesLabel}>Languages:</span>
                {healer.languages.join(', ')}
              </div>

              <div className={styles.expertiseRow}>
                <span className={styles.expertiseLabel}>Expertise:</span>
                <span className={styles.expertiseText}>
                  {healer.focusAreas.join(', ')}
                </span>
              </div>
            </div>
          </section>

          {/* Details Card containing all 3 sections */}
          <div className={styles.detailsCard}>
            {/* About */}
            <section className={styles.aboutSection}>
              <div className={styles.aboutHeader}>
                <User className={styles.aboutIcon} size={22} style={{ color: 'var(--color-shehealy-rose-text)' }} />
                <h2 className={styles.aboutTitle}>About the Healer</h2>
              </div>
              <p className={styles.bioText}>{healer.bio}</p>
            </section>

            <hr className={styles.innerDivider} />

            {/* Education */}
            <section className={styles.educationSection}>
              <div className={styles.educationHeader}>
                <GraduationCap className={styles.educationIcon} size={22} style={{ color: 'var(--color-shehealy-rose-text)' }} />
                <h2 className={styles.educationTitle}>Education</h2>
              </div>
              {healer.education && healer.education.length > 0 ? (
                <div className={styles.timeline}>
                  {healer.education.map((entry, index) => (
                    <div key={index} className={styles.timelineItem}>
                      {entry.degree} from {entry.school_college}
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.bioText} style={{ marginLeft: '12px' }}>
                  No educational qualifications listed.
                </p>
              )}
            </section>

            <hr className={styles.innerDivider} />

            {/* Availability */}
            <section className={styles.availabilitySection}>
              <div className={styles.availabilityHeader}>
                <Calendar className={styles.availabilityIcon} size={22} style={{ color: 'var(--color-shehealy-rose-text)' }} />
                <h2 className={styles.availabilityTitle}>Availability</h2>
              </div>
              <div className={styles.availabilityList}>
                <div className={styles.availabilityItem}>
                  <MapPin className={styles.availabilityIcon} size={16} />
                  <span className={styles.availabilityText}>
                    <strong>Location:</strong> {location}
                  </span>
                </div>
                <div className={styles.availabilityItem}>
                  <Calendar className={styles.availabilityIcon} size={16} />
                  <span className={styles.availabilityText}>
                    <strong>Days:</strong> {daysStr}
                  </span>
                </div>
                <div className={styles.availabilityItem}>
                  <Clock className={styles.availabilityIcon} size={16} />
                  <span className={styles.availabilityText}>
                    <strong>Time:</strong> {timeStr}
                  </span>
                </div>
                <div className={styles.availabilityItem}>
                  <CreditCard className={styles.availabilityIcon} size={16} />
                  <span className={styles.availabilityText}>
                    <strong>Fee:</strong> {feeStr}
                  </span>
                </div>
              </div>
            </section>
          </div>

          <section className={styles.testimonialsSection}>
            <div className={styles.testimonialsIntro}>
              <h2 className={styles.testimonialsTitle}>
                Sometimes a <em>little reassurance</em> is all we need
              </h2>
              <p className={styles.testimonialsText}>
                Here's how we've helped others find mental clarity, emotional
                support, and a renewed sense of self. Their experiences inspire
                us - and we hope they inspire you too.
              </p>
            </div>
            <ReviewCarousel healerName={healer.name} />
          </section>
        </div>

        {/* Right: Healer Booking Card */}
        <aside style={{ position: 'sticky', top: '24px' }}>
          <HealerBookingCard
            healer={healer}
            isCompact={true}
            isPortal={true}
            initialSelectedSlotId={initialSelectedSlotId}
          />
        </aside>
      </div>
    </main>
  );
}
