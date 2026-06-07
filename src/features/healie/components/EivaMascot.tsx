"use client";

import Image from "next/image";

import styles from "@/src/features/healie/components/EivaMascot.module.css";

export type EivaMascotTone =
  | "critical"
  | "low"
  | "steady"
  | "good"
  | "bright"
  | "default";

type EivaMascotProps = {
  tone?: EivaMascotTone;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const MASCOT_IMAGE_BY_TONE: Record<EivaMascotTone, string> = {
  critical: "/images/eiva/moods/critical.png",
  low: "/images/eiva/moods/low.png",
  steady: "/images/eiva/moods/steady.png",
  good: "/images/eiva/moods/good.png",
  bright: "/images/eiva/moods/bright.png",
  default: "/images/eiva/eiva-mascot.png",
};

function buildClassName(parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function EivaMascot({
  tone = "default",
  size = "md",
  className,
}: EivaMascotProps) {
  const imageSrc = MASCOT_IMAGE_BY_TONE[tone];

  return (
    <span
      aria-hidden="true"
      className={buildClassName([
        styles.root,
        styles[`tone${tone.charAt(0).toUpperCase()}${tone.slice(1)}`],
        styles[`size${size.charAt(0).toUpperCase()}${size.slice(1)}`],
        className,
      ])}
    >
      <span className={styles.halo} />
      <span className={`${styles.sparkle} ${styles.sparkleLeft}`} />
      <span className={`${styles.sparkle} ${styles.sparkleRight}`} />
      <span className={styles.glow} />
      <Image
        src={imageSrc}
        alt=""
        width={128}
        height={128}
        className={styles.image}
        priority={false}
      />
    </span>
  );
}
