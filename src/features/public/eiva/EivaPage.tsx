'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';

import { homepageEase } from '@/src/features/public/homepage/motion';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

const eivaNavLinks = [
  { label: 'Home', href: '/' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Eiva', href: '/eiva' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/about' },
] as const;

const feelingBullets = [
  'The overthinking.',
  'The loneliness.',
  'The anxiety that arrives for no reason.',
  "The feelings you can't quite explain.",
] as const;

const conversationOptions = ['Anxious', 'Lonely', 'Overwhelmed', 'Just Curious'] as const;

const featureCards = [
  {
    title: 'Listens First',
    body: 'Eiva is designed to listen and understand before offering guidance.',
    icon: 'heart',
  },
  {
    title: 'Checks In',
    body: 'Gentle check-ins that encourage reflection and self-awareness.',
    icon: 'sprout',
  },
  {
    title: 'Grows With You',
    body: 'Future versions may remember your journey and support you better over time.',
    icon: 'star',
  },
  {
    title: 'Guided Support',
    body: 'Exercises and tools to help you feel calmer and more grounded.',
    icon: 'lotus',
  },
  {
    title: 'Always Here',
    body: 'Available day or night, whenever you need a safe space.',
    icon: 'moon',
  },
  {
    title: 'Built Responsibly',
    body: 'Developed with privacy, safety, and emotional wellbeing at the center.',
    icon: 'shield',
  },
] as const;

const reactionOptions = [
  'I’d talk to Eiva',
  'I want a desk companion',
  'The memory idea feels special',
  'I’d share how I’m feeling',
] as const;

const placementOptions = ['Work desk', 'Bedside table', 'In my bag', 'At home corners'] as const;

const reactionNotes: Record<(typeof reactionOptions)[number], string> = {
  'I’d talk to Eiva':
    'That points toward a version of Eiva that feels emotionally safe, immediate, and easy to open up to.',
  'I want a desk companion':
    'That reinforces the idea of Eiva as a calm, visible presence woven into everyday life.',
  'The memory idea feels special':
    'The memory direction matters because being remembered can make support feel more personal and human.',
  'I’d share how I’m feeling':
    'That suggests Eiva should feel inviting and low-pressure, especially in moments that are hard to explain.',
};

const placementNotes: Record<(typeof placementOptions)[number], string> = {
  'Work desk':
    'A work-desk placement makes Eiva feel like a steady companion for stressful and distracted parts of the day.',
  'Bedside table':
    'A bedside presence points toward reassurance, winding down, and gentle emotional support at quieter times.',
  'In my bag':
    'That makes Eiva feel portable and grounding, like a familiar emotional anchor you can carry with you.',
  'At home corners':
    'That home placement gives Eiva a softer, ambient role inside everyday routines and comforting spaces.',
};

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 20.2 4.85 13.4a4.82 4.82 0 0 1 6.83-6.82L12 7l.32-.42a4.82 4.82 0 1 1 6.83 6.82L12 20.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SproutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 19V10m0 0c0-3.2 2.7-5.5 6.5-5.5 0 3.7-2.5 6.5-6.5 6.5Zm0 0c0-3.2-2.7-5.5-6.5-5.5 0 3.7 2.5 6.5 6.5 6.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="m12 4 2.35 4.76 5.26.77-3.8 3.7.9 5.22L12 16.07 7.29 18.45l.9-5.22-3.8-3.7 5.26-.77Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LotusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 7.5c1.4 1.28 2.1 2.74 2.1 4.35 0 2.2-1.4 4.15-2.1 4.9-.7-.75-2.1-2.7-2.1-4.9 0-1.61.7-3.07 2.1-4.35Zm0 9.25c1.68 1.98 3.9 3 6.65 3-1.32-3.63-3.54-5.45-6.65-5.45-3.1 0-5.33 1.82-6.65 5.45 2.75 0 4.98-1.02 6.65-3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M16.8 15.7A7 7 0 0 1 8.3 7.2a7.5 7.5 0 1 0 8.5 8.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 4.5 18.5 7v4.95c0 3.9-2.66 6.92-6.5 7.95-3.84-1.03-6.5-4.05-6.5-7.95V7L12 4.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8">
      <path
        d="M6.4 12.9c0-3 1.6-5.24 4.16-6.66l.94 1.58c-1.42.87-2.17 2-2.34 3.38h2.9v5.24H6.4V12.9Zm8.64 0c0-3 1.57-5.24 4.13-6.66l.97 1.58c-1.45.87-2.2 2-2.36 3.38h2.91v5.24h-5.65V12.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="m12 3 1.35 5.65L19 10l-5.65 1.35L12 17l-1.35-5.65L5 10l5.65-1.35Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChatSendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="m5 12 13-7-3 7 3 7-13-7Zm0 0h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FeatureIcon({ kind }: { kind: (typeof featureCards)[number]['icon'] }) {
  switch (kind) {
    case 'heart':
      return <HeartIcon />;
    case 'sprout':
      return <SproutIcon />;
    case 'star':
      return <StarIcon />;
    case 'lotus':
      return <LotusIcon />;
    case 'moon':
      return <MoonIcon />;
    case 'shield':
      return <ShieldIcon />;
    default:
      return null;
  }
}

type ButtonLinkProps = {
  href: string;
  label: string;
  variant?: 'primary' | 'secondary';
};

function ButtonLink({ href, label, variant = 'primary' }: ButtonLinkProps) {
  const isPrimary = variant === 'primary';

  return (
    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
      <Link
        href={href}
        className={`inline-flex min-h-14 items-center gap-3 rounded-full px-7 text-sm font-semibold shadow-[0_20px_40px_rgba(138,105,211,0.16)] transition duration-300 ${
          isPrimary
            ? 'bg-[linear-gradient(135deg,#b58cff,#8f62f4)] text-white hover:brightness-105'
            : 'border border-white/70 bg-white/82 text-shehealy-ink hover:bg-white'
        }`.trim()}
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/18 text-current">
          {isPrimary ? <HeartIcon /> : <ArrowIcon />}
        </span>
        {label}
      </Link>
    </motion.div>
  );
}

function MascotCard({
  className,
  imageClassName,
  alt,
}: {
  className?: string;
  imageClassName?: string;
  alt: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[2.5rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(244,232,255,0.92))] shadow-[0_28px_80px_rgba(148,121,196,0.14)] ${className ?? ''}`.trim()}
    >
      <div className="absolute inset-x-[12%] top-[8%] h-[74%] rounded-full bg-[radial-gradient(circle,rgba(203,171,255,0.58)_0%,rgba(203,171,255,0.16)_50%,rgba(203,171,255,0)_76%)] blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.85),transparent_34%)]" />
      <div className="relative aspect-[4/5]">
        <Image
          src="/eiva/eiva-mascot.png"
          alt={alt}
          fill
          sizes="(max-width: 768px) 90vw, 34rem"
          className={`object-contain p-5 ${imageClassName ?? ''}`.trim()}
        />
      </div>
    </div>
  );
}

function SmallPlantPlaceholder() {
  return (
    <div className="relative h-28 w-24">
      <div className="absolute left-1/2 top-0 h-12 w-12 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(215,192,255,0.92),rgba(189,159,246,0.72))]" />
      <div className="absolute left-[28%] top-0 h-10 w-8 -rotate-12 rounded-[100%_0_100%_0/100%_0_100%_0] bg-[linear-gradient(180deg,#d8c2ff,#b592ff)]" />
      <div className="absolute right-[28%] top-0 h-10 w-8 rotate-12 rounded-[0_100%_0_100%/0_100%_0_100%] bg-[linear-gradient(180deg,#d8c2ff,#b592ff)]" />
      <div className="absolute left-1/2 top-7 h-8 w-[3px] -translate-x-1/2 rounded-full bg-[#c3a1ff]" />
      <div className="absolute bottom-0 left-1/2 h-12 w-16 -translate-x-1/2 rounded-[1.4rem_1.4rem_1.8rem_1.8rem] bg-[linear-gradient(180deg,#fbf6ff,#ead8ff)] shadow-[0_18px_35px_rgba(182,151,230,0.3)]" />
      <div className="absolute bottom-3 left-1/2 h-4 w-4 -translate-x-1/2 text-[#b58cff]">
        <HeartIcon />
      </div>
    </div>
  );
}

function NotebookPlaceholder() {
  return (
    <div className="relative mx-auto flex h-[18rem] w-full max-w-md items-center justify-center">
      <div className="absolute right-2 top-10 h-28 w-24 rotate-[6deg] rounded-[1.3rem] border border-[#f5df9f] bg-[linear-gradient(180deg,#fff4ce,#ffe9ab)] p-4 shadow-[0_20px_35px_rgba(233,204,124,0.24)]">
        <p className="text-sm font-semibold leading-5 text-[#7c6950]">Designing with care and heart</p>
        <div className="mt-3 flex items-center gap-2 text-[#c38df8]">
          <HeartIcon />
          <SparkleIcon />
        </div>
      </div>
      <div className="relative h-64 w-44 -rotate-[16deg] rounded-[1.8rem] border border-[#dcc4ff] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(247,239,255,0.96))] shadow-[0_28px_55px_rgba(181,148,233,0.16)]">
        <div className="absolute bottom-4 left-4 top-4 w-3 rounded-full bg-[repeating-linear-gradient(180deg,#ceb1ff_0_12px,transparent_12px_20px)]" />
        <div className="absolute inset-y-5 left-9 right-5 rounded-[1.2rem] border border-dashed border-[#d9c2ff]" />
        <div className="absolute left-1/2 top-[4.6rem] h-24 w-24 -translate-x-1/2 rounded-full border border-[#d2b6ff] bg-[radial-gradient(circle,rgba(242,231,255,1),rgba(233,219,255,0.88))]" />
        <div className="absolute left-1/2 top-[5.1rem] h-16 w-16 -translate-x-1/2">
          <div className="relative h-full w-full rounded-full border border-[#d2b6ff] bg-white/70">
            <div className="absolute left-3 top-6 h-2 w-2 rounded-full bg-[#3b2f57]" />
            <div className="absolute right-3 top-6 h-2 w-2 rounded-full bg-[#3b2f57]" />
            <div className="absolute left-1/2 top-9 h-1 w-4 -translate-x-1/2 rounded-full bg-[#3b2f57]" />
            <div className="absolute bottom-2 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full bg-[linear-gradient(180deg,#ccabff,#a57bf4)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function EivaPage() {
  const [selectedReaction, setSelectedReaction] = useState<(typeof reactionOptions)[number] | null>(
    null,
  );
  const [selectedPlacement, setSelectedPlacement] = useState<(typeof placementOptions)[number] | null>(
    null,
  );

  const feedbackSummary = useMemo(() => {
    if (!selectedReaction && !selectedPlacement) {
      return 'Choose what resonates with you, and we’ll reflect back the direction you’re helping shape.';
    }

    return [
      selectedReaction ? reactionNotes[selectedReaction] : null,
      selectedPlacement ? placementNotes[selectedPlacement] : null,
    ]
      .filter(Boolean)
      .join(' ');
  }, [selectedPlacement, selectedReaction]);

  return (
    <main className="overflow-x-hidden bg-[linear-gradient(180deg,#fffdfd_0%,#fbf6ff_24%,#f9f3ff_56%,#fffdfd_100%)] text-shehealy-ink">
      <section className="relative overflow-hidden border-b border-white/45">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_18%,rgba(228,214,255,0.7),transparent_24%),radial-gradient(circle_at_85%_20%,rgba(220,203,255,0.78),transparent_20%),radial-gradient(circle_at_86%_28%,rgba(255,255,255,0.95),transparent_12%),linear-gradient(180deg,#fffefd_0%,#f7efff_52%,#f6efff_100%)]" />
        <motion.div
          animate={{ x: [0, 12, 0], y: [0, -10, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-20 top-24 h-72 w-72 rounded-full bg-[#f6dfff]/60 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -14, 0], y: [0, 16, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-[-6rem] top-8 h-80 w-80 rounded-full bg-[#dccccf]/65 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-6 pb-12 pt-6 sm:px-8 lg:px-10 lg:pb-0">
          <header className="rounded-full border border-white/70 bg-white/70 px-5 py-4 shadow-[0_18px_45px_rgba(168,142,215,0.08)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-4">
              <Link href="/" className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-[0.26em] text-shehealy-ink">
                <span className="text-[#b58cff]">
                  <HeartIcon />
                </span>
                SheHealy
              </Link>

              <nav className="hidden items-center gap-2 md:flex">
                {eivaNavLinks.map((link) => {
                  const isCurrent = link.href === '/eiva';

                  return (
                    <Link
                      key={link.label}
                      href={link.href}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        isCurrent
                          ? 'bg-[#efe3ff] text-[#8d64e9] shadow-sm'
                          : 'text-shehealy-muted hover:bg-white hover:text-shehealy-ink'
                      }`.trim()}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </nav>

              <Link
                href="/auth?type=patient"
                className="inline-flex min-h-11 items-center rounded-full border border-[#d7c0ff] bg-white/82 px-5 text-sm font-semibold text-[#9467f1] shadow-sm transition hover:bg-white"
              >
                Sign In
              </Link>
            </div>
          </header>

          <div className="grid items-center gap-10 py-14 lg:min-h-[calc(100vh-7rem)] lg:grid-cols-[0.84fr_1.16fr] lg:py-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.78, ease: homepageEase }}
              className="max-w-xl"
            >
              <p className="text-sm font-semibold uppercase tracking-[0.34em] text-[#9d77f2]">
                Introducing Eiva
              </p>
              <h1
                aria-label="Meet Eiva."
                className="mt-6 font-display text-5xl font-semibold leading-[0.92] tracking-[-0.07em] text-shehealy-ink sm:text-6xl lg:text-[5.35rem]"
              >
                Meet <span className="text-[#9f73ff]">Eiva.</span>
              </h1>
              <p className="mt-6 max-w-lg text-[1.85rem] leading-[1.18] tracking-[-0.04em] text-shehealy-ink sm:text-[2.3rem]">
                A companion for the moments you don&apos;t want to carry alone.
              </p>
              <p className="mt-6 max-w-md text-lg leading-8 text-shehealy-muted">
                Eiva is an AI-powered companion designed to listen, understand, and support you any time you need a gentle presence.
              </p>

              <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                <ButtonLink href="#interest" label="Talk to Eiva" />
                <ButtonLink href="#story" label="Learn More" variant="secondary" />
              </div>

              <div className="mt-8 flex items-center gap-3 text-sm font-medium text-shehealy-muted">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/80 text-[#9d77f2] shadow-sm">
                  <ShieldIcon />
                </span>
                Private. Secure. Built with care.
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, ease: homepageEase }}
              className="relative"
            >
              <div className="absolute inset-0 rounded-[3rem] bg-[radial-gradient(circle_at_center,rgba(218,199,255,0.42),transparent_58%)] blur-3xl" />
              <div className="absolute inset-y-[10%] right-[5%] w-[78%] rounded-full border border-white/45" />
              <div className="absolute right-[8%] top-[12%] h-3 w-3 rounded-full bg-white/80 shadow-[0_0_22px_rgba(255,255,255,0.9)]" />
              <div className="absolute left-[10%] top-[28%] h-2.5 w-2.5 rounded-full bg-white/65 shadow-[0_0_20px_rgba(255,255,255,0.8)]" />
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                className="relative"
              >
                <MascotCard
                  alt="Eiva holding a lavender heart"
                  className="mx-auto max-w-[42rem] rounded-[3.2rem] border-none bg-transparent shadow-none"
                  imageClassName="p-0 sm:p-4"
                />
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      <SectionReveal
        as="section"
        id="story"
        className="px-6 py-20 sm:px-8 lg:px-10 lg:py-24"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.92fr_0.78fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2]">
              Some feelings are hard to sut loud
            </p>
            <h2 className="mt-5 max-w-lg font-display text-4xl font-semibold leading-[1.02] tracking-[-0.06em] text-shehealy-ink sm:text-5xl">
              It&apos;s okay to feel everything.
            </h2>
            <ul className="mt-8 space-y-4">
              {feelingBullets.map((item) => (
                <li key={item} className="flex items-center gap-3 text-lg text-shehealy-muted">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#f3e9ff] text-[#a176ff]">
                    <SparkleIcon />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 space-y-2 text-xl leading-9 tracking-[-0.03em]">
              <p className="text-[#9c73ff]">Sometimes you don&apos;t need advice.</p>
              <p className="text-shehealy-muted">Sometimes you just need somewhere to begin.</p>
            </div>
          </div>

          <div className="mx-auto w-full max-w-lg rounded-[2.6rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(247,239,255,0.94))] p-8 shadow-[0_28px_70px_rgba(155,125,212,0.1)]">
            <div className="text-[#b58cff]">
              <QuoteIcon />
            </div>
            <div className="mt-2 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
              <p className="max-w-xs text-3xl leading-[1.45] tracking-[-0.04em] text-shehealy-ink">
                I&apos;m here for the little moments that feel too big to handle.
              </p>
              <div className="justify-self-center sm:justify-self-end">
                <SmallPlantPlaceholder />
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal as="section" className="px-6 py-14 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-6xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2]">
            Talk to Eiva
          </p>
          <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.06em] text-shehealy-ink sm:text-5xl">
            How are you feeling today?
          </h2>
        </div>

        <div className="mx-auto mt-10 grid max-w-6xl gap-6 lg:grid-cols-[0.28fr_0.5fr_0.22fr] lg:items-center">
          <div className="rounded-[2rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(245,236,255,0.92))] p-5 text-left shadow-[0_24px_55px_rgba(157,125,216,0.08)]">
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 overflow-hidden rounded-full border border-white/70 bg-[#f4eaff]">
                <Image
                  src="/eiva/eiva-mascot.png"
                  alt="Eiva profile icon"
                  fill
                  sizes="3rem"
                  className="object-contain p-1"
                />
              </div>
              <div>
                <p className="text-lg font-semibold text-shehealy-ink">Eiva</p>
                <p className="text-sm text-[#8dc887]">Online</p>
              </div>
            </div>
            <div className="mt-6">
              <MascotCard
                alt="Eiva mini companion card"
                className="rounded-[1.8rem] border-white/60 bg-[linear-gradient(180deg,rgba(250,244,255,0.96),rgba(240,228,255,0.96))] shadow-none"
                imageClassName="p-4"
              />
            </div>
            <p className="mt-4 text-sm leading-6 text-shehealy-muted">
              Your conversations are private and secure.
            </p>
          </div>

          <div className="rounded-[2.4rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(249,244,255,0.96))] p-6 shadow-[0_28px_80px_rgba(157,125,216,0.12)] backdrop-blur-xl sm:p-8">
            <div className="space-y-3 text-left">
              <div className="text-[#b58cff]">
                <SparkleIcon />
              </div>
              <p className="text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                Hi there 👋
              </p>
              <p className="text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                I&apos;m Eiva.
              </p>
              <div className="flex items-end justify-between gap-4">
                <p className="text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                  How are you feeling today?
                </p>
                <span className="text-xs font-medium uppercase tracking-[0.24em] text-shehealy-muted">
                  10:30 AM
                </span>
              </div>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {conversationOptions.map((option, index) => (
                <motion.button
                  key={option}
                  type="button"
                  whileHover={{ y: -2 }}
                  className={`rounded-[1.1rem] px-5 py-3 text-sm font-semibold shadow-sm transition ${
                    index === 0 || index === 2
                      ? 'bg-[linear-gradient(135deg,#efe0ff,#e7d3ff)] text-[#6e4ab1]'
                      : 'bg-[linear-gradient(135deg,#fff0f7,#eef3ff)] text-[#6b5c89]'
                  }`.trim()}
                >
                  {option}
                </motion.button>
              ))}
            </div>

            <div className="mt-8 flex items-center justify-between rounded-full border border-[#eee3ff] bg-white/88 px-5 py-3 text-sm text-shehealy-muted">
              <span>Type a message...</span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#b58cff,#8d62f4)] text-white">
                <ChatSendIcon />
              </span>
            </div>
          </div>

          <div className="hidden text-left lg:block">
            <div className="ml-4 flex items-center gap-3 text-base text-shehealy-muted">
              <svg viewBox="0 0 120 80" aria-hidden="true" className="h-20 w-24 text-[#b8a0ef]">
                <path
                  d="M8 15c26 0 39 10 50 27 10 15 17 23 38 26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="m86 66 11 1-6-9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <p>Start a conversation.</p>
                <p>I&apos;m listening.</p>
                <div className="mt-4 text-[#df9fc9]">
                  <HeartIcon />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal as="section" className="px-6 py-14 sm:px-8 lg:px-10 lg:py-18">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2]">
            What makes Eiva different?
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
            {featureCards.map((card, index) => (
              <SectionReveal
                key={card.title}
                delay={0.05 * index}
                className="rounded-[1.9rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(249,243,255,0.96))] p-6 text-center shadow-[0_16px_40px_rgba(155,125,212,0.08)]"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f2e7ff] text-[#9d77f2]">
                  <FeatureIcon kind={card.icon} />
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                  {card.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-shehealy-muted">{card.body}</p>
              </SectionReveal>
            ))}
          </div>
        </div>
      </SectionReveal>

      <SectionReveal as="section" className="px-6 py-14 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 rounded-[2.8rem] border border-white/60 bg-[linear-gradient(135deg,rgba(232,215,255,0.9),rgba(243,233,255,0.96),rgba(232,216,255,0.92))] px-8 py-10 shadow-[0_28px_80px_rgba(157,125,216,0.12)] lg:grid-cols-[0.92fr_1.08fr] lg:px-12 lg:py-12">
          <div className="relative flex items-center justify-center overflow-hidden rounded-[2.3rem] bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.76),rgba(255,255,255,0)_62%)] py-8">
            <div className="absolute left-10 top-10 h-2.5 w-2.5 rounded-full bg-white/80 shadow-[0_0_20px_rgba(255,255,255,0.95)]" />
            <div className="absolute right-16 top-16 h-2 w-2 rounded-full bg-white/75 shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
            <div className="absolute bottom-12 left-20 h-2 w-2 rounded-full bg-white/75 shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
            <div className="absolute bottom-0 left-1/2 h-20 w-64 -translate-x-1/2 rounded-full bg-white/70 blur-xl" />
            <div className="relative max-w-[18rem]">
              <MascotCard
                alt="Eiva resting on clouds"
                className="rounded-[2.4rem] border-none bg-transparent shadow-none"
                imageClassName="p-1"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="text-[#b58cff]">
              <QuoteIcon />
            </div>
            <h2 className="mt-2 max-w-xl font-display text-4xl font-semibold leading-[1.02] tracking-[-0.06em] text-shehealy-ink sm:text-5xl">
              Imagine having a companion who remembers.
            </h2>
            <div className="mt-8 max-w-lg rounded-[1.6rem] border border-white/70 bg-white/86 px-6 py-5 text-lg leading-8 text-shehealy-muted shadow-[0_18px_40px_rgba(159,126,218,0.08)]">
              “I remember yesterday felt difficult. How are you feeling today?”
            </div>
            <div className="mt-8 space-y-2 text-2xl leading-9 tracking-[-0.03em]">
              <p className="text-shehealy-muted">Not because you asked.</p>
              <p className="text-shehealy-ink">Because you mattered.</p>
            </div>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal as="section" className="px-6 py-14 sm:px-8 lg:px-10 lg:py-18">
        <div className="mx-auto grid max-w-6xl gap-10 rounded-[2.8rem] border border-white/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(249,243,255,0.94))] px-8 py-10 shadow-[0_24px_70px_rgba(157,125,216,0.1)] lg:grid-cols-[0.9fr_1.1fr] lg:px-12 lg:py-12">
          <div className="max-w-lg">
            <p className="inline-flex rounded-full bg-[#f0e6ff] px-4 py-2 text-sm font-semibold uppercase tracking-[0.24em] text-[#9d77f2]">
              In Development
            </p>
            <h2 className="mt-6 font-display text-4xl font-semibold leading-[1.04] tracking-[-0.06em] text-shehealy-ink sm:text-5xl">
              Built carefully. For people.
            </h2>
            <div className="mt-6 space-y-4 text-lg leading-8 text-shehealy-muted">
              <p>
                Eiva is currently an experimental concept being researched and tested by the SheHealy team.
              </p>
              <p>
                Our goal is to explore how emotionally intelligent AI companions can help people feel more supported, more understood, and less alone.
              </p>
            </div>
          </div>

          <NotebookPlaceholder />
        </div>
      </SectionReveal>

      <SectionReveal
        as="section"
        id="interest"
        className="px-6 pb-12 pt-8 sm:px-8 lg:px-10 lg:pb-16"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.42fr_0.58fr] lg:items-end">
          <div className="max-w-sm">
            <MascotCard
              alt="Eiva by the final call to action"
              className="rounded-[2.8rem] border-none bg-transparent shadow-none"
              imageClassName="p-1"
            />
          </div>

          <div>
            <h2 className="max-w-2xl font-display text-4xl font-semibold leading-[1.02] tracking-[-0.06em] text-shehealy-ink sm:text-5xl lg:text-[4.3rem]">
              The future of support may feel a little more personal.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-8 text-shehealy-muted">
              We&apos;re building Eiva thoughtfully, responsibly, and with human wellbeing at the heart of everything we do.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <ButtonLink href="/about" label="Join the Waitlist" />
              <ButtonLink href="#share-thoughts" label="Share Your Thoughts" variant="secondary" />
            </div>

            <div
              id="share-thoughts"
              className="mt-10 rounded-[2.2rem] border border-white/70 bg-white/82 p-6 shadow-[0_20px_50px_rgba(157,125,216,0.08)]"
            >
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#9d77f2]">
                Share your thoughts
              </p>

              <div className="mt-5">
                <p className="text-sm font-semibold text-shehealy-ink">What feels most compelling?</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {reactionOptions.map((option) => {
                    const selected = selectedReaction === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSelectedReaction(option)}
                        aria-pressed={selected}
                        className={`rounded-full border px-5 py-3 text-sm font-semibold transition ${
                          selected
                            ? 'border-[#ceb6ff] bg-[#efe3ff] text-[#7b56c0] shadow-sm'
                            : 'border-white/70 bg-[#fcf8ff] text-shehealy-muted hover:bg-white hover:text-shehealy-ink'
                        }`.trim()}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6">
                <p className="text-sm font-semibold text-shehealy-ink">Where does Eiva belong most naturally?</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {placementOptions.map((option) => {
                    const selected = selectedPlacement === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSelectedPlacement(option)}
                        aria-pressed={selected}
                        className={`rounded-full border px-5 py-3 text-sm font-semibold transition ${
                          selected
                            ? 'border-[#ceb6ff] bg-[#efe3ff] text-[#7b56c0] shadow-sm'
                            : 'border-white/70 bg-[#fcf8ff] text-shehealy-muted hover:bg-white hover:text-shehealy-ink'
                        }`.trim()}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 rounded-[1.6rem] border border-[#eee3ff] bg-[linear-gradient(180deg,#fffdfd,#f9f1ff)] px-5 py-5">
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-[#9d77f2]">
                  Your signal
                </p>
                <p className="mt-3 text-sm leading-7 text-shehealy-muted">{feedbackSummary}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-12 max-w-6xl border-t border-white/60 pt-6 text-center text-sm text-shehealy-muted">
          <span className="inline-flex items-center gap-2">
            <span className="text-[#b58cff]">
              <HeartIcon />
            </span>
            Your feelings are valid. Your story matters. And you deserve support.
          </span>
        </div>
      </SectionReveal>
    </main>
  );
}
