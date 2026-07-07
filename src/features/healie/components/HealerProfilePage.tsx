import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Brain, Award, Leaf, ChevronLeft, Calendar, MapPin, Clock, CreditCard, GraduationCap } from 'lucide-react';
import { getHealerRecurringAvailabilityRule } from '@/src/shared/lib/healerRecurringAvailabilityCore';

import BookAppointmentButton from '@/src/features/healie/components/BookAppointmentButton';
import ReviewCarousel from '@/src/features/healie/components/ReviewCarousel';
import styles from '@/src/features/healie/components/HealerProfilePage.module.css';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import { getHealerById } from '@/src/shared/lib/healers';

function getAvailabilityDetails(healer: any, rule: any) {
  // 1. Location
  const modes = healer.consultationModes || [];
  let location = "Online";
  if (modes.includes("in_person")) {
    location = modes.length > 1 ? "Hybrid" : "In-Clinic";
  }

  // 2. Days
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let daysStr = "";
  if (rule?.weekdays && rule.weekdays.length > 0) {
    const sortedWeekdays = [...rule.weekdays].sort((a, b) => {
      const valA = a === 0 ? 7 : a;
      const valB = b === 0 ? 7 : b;
      return valA - valB;
    });
    
    const isAllWeek = sortedWeekdays.length === 7;
    const isMonFri = sortedWeekdays.length === 5 && !sortedWeekdays.includes(0) && !sortedWeekdays.includes(6);
    
    if (isAllWeek) {
      daysStr = "Mon - Sun";
    } else if (isMonFri) {
      daysStr = "Mon - Fri";
    } else {
      daysStr = sortedWeekdays.map(d => weekdayNames[d]).join(", ");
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
      daysStr = sortedUnique.map(d => weekdayNames[d]).join(", ");
    } else {
      daysStr = "Mon - Fri";
    }
  } else {
    daysStr = "Mon - Fri";
  }

  // 3. Time
  let timeStr = "By Appointment";
  if (rule?.start_time && rule?.end_time) {
    const formatTimePart = (t: string) => {
      const parts = t.split(":");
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
      timeStr = "10:00 - 18:00";
    }
  } else {
    timeStr = "10:00 - 18:00";
  }

  // 4. Fee
  const currencySymbol = healer.feeCurrency === "INR" || !healer.feeCurrency ? "₹" : "$";
  const feeStr = healer.feeAmount !== null ? `${currencySymbol}${healer.feeAmount}` : "Free";

  return { location, daysStr, timeStr, feeStr };
}

type HealerProfilePageProps = {
  healerId: string;
  initialSelectedSlotId?: string;
  autoOpenBooking?: boolean;
  isPortal?: boolean;
};

export default async function HealerProfilePage({
  healerId,
  initialSelectedSlotId,
  autoOpenBooking,
  isPortal = true,
}: HealerProfilePageProps) {
  const healer = await getHealerById(healerId);

  if (!healer) {
    notFound();
  }

  const rule = await getHealerRecurringAvailabilityRule(healer.userId);
  const { location, daysStr, timeStr, feeStr } = getAvailabilityDetails(healer, rule);

  return (
    <main className={styles.shell}>
      {/* Curved background pattern banner with profile details inside */}
      <div className={styles.banner}>
        <div className={styles.bannerContent}>
          <ProfilePhoto
            src={healer.photoUrl}
            alt={`${healer.name} profile photo`}
            size="xl"
            className={styles.profileImg}
          />
          <div className={styles.infoCol}>
            <h1 className={styles.name}>{healer.name}</h1>
            {healer.specialization ? (
              <p className={styles.specializationText}>
                {healer.specialization}
              </p>
            ) : null}
            
            <div className={styles.metaRow}>
              <div className={styles.roleRow}>
                <Brain className={styles.metaIcon} size={16} />
                <span className={styles.roleText}>{healer.title}</span>
              </div>
              <div className={styles.experienceRow}>
                <Award className={styles.metaIcon} size={16} />
                <span className={styles.expText}>
                  {healer.experienceYears < 1 ? "Fresher" : `${healer.experienceYears}+ years of experience`}
                </span>
              </div>
            </div>



            <div className={styles.languagesLine}>
              <span className={styles.languagesLabel}>LANGUAGES:</span>
              <span className={styles.languagesText}>
                {healer.languages.join(", ")}
              </span>
            </div>

            <div className={styles.expertiseInlineRow}>
              <span className={styles.expertiseLabel}>EXPERTISE:</span>
              <span className={styles.expertiseText}>
                {healer.focusAreas.join(", ")}
              </span>
            </div>

            <div className={styles.availabilityRow}>
              <div className={styles.availabilityItem}>
                <MapPin size={14} className={styles.availabilityIcon} />
                <span className={styles.availabilityText}>
                  <strong>Location:</strong> {location}
                </span>
              </div>
              <div className={styles.availabilityItem}>
                <Calendar size={14} className={styles.availabilityIcon} />
                <span className={styles.availabilityText}>
                  <strong>Days:</strong> {daysStr}
                </span>
              </div>
              <div className={styles.availabilityItem}>
                <Clock size={14} className={styles.availabilityIcon} />
                <span className={styles.availabilityText}>
                  <strong>Time:</strong> {timeStr}
                </span>
              </div>
              <div className={styles.availabilityItem}>
                <CreditCard size={14} className={styles.availabilityIcon} />
                <span className={styles.availabilityText}>
                  <strong>Fee:</strong> {feeStr}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.bannerActions}>
            <BookAppointmentButton
              healer={healer}
              isPortal={isPortal}
              initialSelectedSlotId={initialSelectedSlotId}
              autoOpenBooking={autoOpenBooking}
            />
          <Link className={styles.backCta} href={isPortal ? "/healie/healers" : "/healers"}>
            <ChevronLeft size={16} />
            Back to therapists
          </Link>
        </div>
      </div>

      <div className={styles.layout}>

        {/* About Me Section */}
        <section className={styles.section}>
          <h2 className={styles.sectionLabel}>About the Healer</h2>
          <p className={styles.bioText}>{healer.bio}</p>
        </section>





        {/* Decorative Leaf Divider */}
        <div className={styles.dividerWrapper}>
          <hr className={styles.dividerLine} />
          <Leaf className={styles.dividerIcon} size={20} />
          <hr className={styles.dividerLine} />
        </div>

        {/* Education Section */}
        <section className={styles.educationSection}>
          <div className={styles.educationHeader}>
            <GraduationCap className={styles.educationIcon} size={24} />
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

        {/* Testimonials Section */}
        <section className={styles.testimonialsSection}>
          <div className={styles.testimonialsGrid}>
            <div className={styles.testimonialsLeft}>
              <h2 className={styles.testimonialsTitle}>
                Sometimes a <em>little reassurance</em> is all we need
              </h2>
              <p className={styles.testimonialsText}>
                Here's how we've helped others find mental clarity, emotional support, and a renewed sense of self. Their experiences inspire us - and we hope they inspire you too.
              </p>
            </div>
            <div className={styles.testimonialsRight}>
              <ReviewCarousel healerName={healer.name} />
            </div>
          </div>
        </section>

        {/* Trust Banner Section */}
        <section className={styles.trustBanner}>
          <svg className={styles.waveSvg} viewBox="0 0 1440 100" fill="none" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0,50 C180,20 360,80 540,55 C720,30 900,90 1080,65 C1260,40 1350,30 1440,50 L1440,100 L0,100 Z" fill="var(--color-shehealy-lilac-200)"/>
          </svg>
          <div className={styles.trustBannerContent}>
            <h3 className={styles.trustTitle}>
              Trusted mental health care,<br />built on empathy
            </h3>
            <p className={styles.trustSubtitle}>
              Licensed therapists, confidentiality-first approach, and structured care plans designed around you
            </p>
            <div className={styles.trustDivider}>
              <svg className={styles.wavyLine} viewBox="0 0 120 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0,5 Q5,0 10,5 T20,5 T30,5 T40,5 T50,5 T60,5 T70,5 T80,5 T90,5 T100,5 T110,5 T120,5" stroke="rgba(82, 67, 112, 0.2)" strokeWidth="1.2" />
              </svg>
              <Leaf className={styles.trustLeafIcon} size={16} />
              <svg className={styles.wavyLine} viewBox="0 0 120 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0,5 Q5,0 10,5 T20,5 T30,5 T40,5 T50,5 T60,5 T70,5 T80,5 T90,5 T100,5 T110,5 T120,5" stroke="rgba(82, 67, 112, 0.2)" strokeWidth="1.2" />
              </svg>
            </div>
          </div>
        </section>

      </div>
    </main>
  );
}
