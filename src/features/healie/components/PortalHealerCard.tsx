import Link from 'next/link';
import { Brain, Award, Clock, CalendarCheck } from 'lucide-react';

import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import type { HealerRecord } from '@/src/shared/lib/healers';
import styles from './PortalHealerCard.module.css';

type PortalHealerCardProps = {
  healer: HealerRecord;
};

function formatNextSlot(startsAt: string): string {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return 'Soon';

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const isToday = date.toDateString() === now.toDateString();
  const isTomorrow = date.toDateString() === tomorrow.toDateString();

  const timeStr = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);

  if (isToday) return `Today, ${timeStr}`;
  if (isTomorrow) return `Tomorrow, ${timeStr}`;

  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatFee(healer: HealerRecord): string {
  if (healer.feeAmount === null || healer.feeAmount === 0) return 'Free';
  const symbol = healer.feeCurrency === 'INR' || !healer.feeCurrency ? '₹' : '$';
  return `${symbol}${healer.feeAmount}`;
}

export default function PortalHealerCard({ healer }: PortalHealerCardProps) {
  const hasSlots = healer.slots.length > 0;
  const nextSlot = hasSlots ? healer.slots[0] : null;
  const feeDisplay = formatFee(healer);
  const visibleTags = healer.focusAreas.slice(0, 3);

  return (
    <article className={styles.card}>
      {/* Top: Photo + Identity */}
      <div className={styles.cardTop}>
        <div className={styles.photoWrap}>
          <ProfilePhoto
            src={healer.photoUrl}
            alt={`${healer.name} profile photo`}
            size="md"
            className={styles.profileImg}
          />
          {hasSlots && <span className={styles.statusDot} aria-label="Available" />}
        </div>

        <div className={styles.infoCol}>
          <h2 className={styles.name}>{healer.name}</h2>

          <div className={styles.metaLine}>
            <Brain className={styles.metaIcon} size={13} />
            <span>{healer.title}</span>
          </div>

          <div className={styles.metaLine}>
            <Award className={styles.metaIcon} size={13} />
            <span>
              {healer.experienceYears === 0
                ? 'New Healer'
                : `${healer.experienceYears} Years Experience`}
            </span>
          </div>

          <div className={styles.languagesLine}>
            <span className={styles.languagesLabel}>Languages:</span>
            {healer.languages.join(', ')}
          </div>
        </div>
      </div>

      {/* Middle: Focus area tags */}
      <div className={styles.tagRow}>
        {visibleTags.map((focus) => (
          <span key={focus} className={styles.tag}>
            {focus}
          </span>
        ))}
        {healer.focusAreas.length > 3 && (
          <span className={styles.tag}>+{healer.focusAreas.length - 3}</span>
        )}
      </div>

      {/* Bottom: Fee, Next slot, Actions */}
      <div className={styles.cardBottom}>
        <div className={styles.availabilityCol}>
          <span className={styles.feeText}>
            {feeDisplay}
            {feeDisplay !== 'Free' && (
              <span className={styles.feeLabel}> / session</span>
            )}
          </span>

          {nextSlot ? (
            <span className={styles.nextSlotBadge}>
              <CalendarCheck className={styles.nextSlotIcon} size={12} />
              {formatNextSlot(nextSlot.startsAt)}
            </span>
          ) : (
            <span className={styles.noSlotsBadge}>
              <Clock className={styles.nextSlotIcon} size={12} />
              No slots right now
            </span>
          )}
        </div>

        <div className={styles.actionsCol}>
          {hasSlots && (
            <Link
              className={styles.bookBtn}
              href={`/healie/healers/${healer.id}/book`}
            >
              Book Now
            </Link>
          )}
          <Link
            className={styles.viewBtn}
            href={`/healie/healers/${healer.id}`}
          >
            View Profile
          </Link>
        </div>
      </div>
    </article>
  );
}
