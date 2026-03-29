'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

import { SectionReveal } from '@/src/components/homepage/SectionReveal';

const steps = [
  {
    number: '01',
    title: 'Share What You’re Going Through',
    description:
      'Answer a few simple questions so we understand you better.',
    href: '/saheli-session',
  },
  {
    number: '02',
    title: 'Get Matched with the Right Expert',
    description:
      'We connect you with a doctor who truly fits your needs.',
    href: '/auth?next=/patient/doctors&type=patient',
  },
  {
    number: '03',
    title: 'Talk Freely, Heal Gradually',
    description:
      'Have meaningful conversations at your own pace and in complete privacy.',
    href: '/auth?type=patient',
  },
];

const trustPoints = [
  {
    label: 'Women-first approach',
    modalTitle: 'Care built around women’s emotional realities',
    modalBody:
      'SheHealy is designed around the way many women actually experience emotional distress: quietly, gradually, and often while still holding everything else together.',
    modalHighlights: [
      'The tone is calmer and more validating from the very first interaction.',
      'The experience is built to reduce shame, pressure, and emotional self-editing.',
      'Support is framed around being understood, not judged or rushed.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
        <path
          d="M12 13.25a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 13.25v6m-2.5-3H14.5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    label: 'Verified professionals',
    modalTitle: 'Support from trusted, qualified professionals',
    modalBody:
      'When someone moves from Saheli into deeper care, the next step should feel credible and reassuring. Trust matters more when a user is already emotionally vulnerable.',
    modalHighlights: [
      'Professionals are presented as thoughtful, human, and dependable.',
      'The journey from first conversation to expert support feels intentional.',
      'Care is positioned as guided by real expertise, not generic advice.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
        <path
          d="m9.25 12 1.75 1.75 3.75-4.25"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 3.75 18.25 6v5.63c0 4-2.74 6.57-6.25 8.62-3.51-2.05-6.25-4.62-6.25-8.62V6L12 3.75Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: '100% private',
    modalTitle: 'Privacy that protects emotional honesty',
    modalBody:
      'People open up differently when they feel safe. Privacy is not only a security promise here, it is a design principle that makes honesty easier.',
    modalHighlights: [
      'The experience encourages reflection without the feeling of being exposed.',
      'Saheli offers a gentler first step before a user shares more with others.',
      'The overall product language reinforces discretion, safety, and personal control.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
        <path
          d="M8.25 10V8.75a3.75 3.75 0 1 1 7.5 0V10"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <rect
          x="5.75"
          y="10"
          width="12.5"
          height="9.5"
          rx="2.25"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M12 13.5v2.5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    label: 'Comfortable experience',
    modalTitle: 'A calmer interface changes how support feels',
    modalBody:
      'Comfort is part of the therapeutic experience. The design should lower friction, soften the emotional temperature, and make the first step feel possible.',
    modalHighlights: [
      'Spacing, copy tone, and pacing are meant to reduce overwhelm.',
      'The interface favors warmth and clarity over clinical heaviness.',
      'Every step is designed to feel gentle enough to continue.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
        <path
          d="M7.25 12.25c.9 1.73 2.5 3 4.75 3s3.85-1.27 4.75-3"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M9 9.5h.01M15 9.5h.01"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M12 20.25c4.56 0 8.25-3.69 8.25-8.25S16.56 3.75 12 3.75 3.75 7.44 3.75 12 7.44 20.25 12 20.25Z"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
    ),
  },
  {
    label: 'Covers anxiety, stress, relationships, burnout',
    modalTitle: 'Support for the things people struggle to explain',
    modalBody:
      'Many women arrive without a neat label for what they are feeling. The experience should make room for anxiety, stress, burnout, relationship pain, and the in-between emotions that are harder to name.',
    modalHighlights: [
      'Users do not need the perfect vocabulary to begin.',
      'The language acknowledges a wider range of emotional strain.',
      'The flow makes it easier to move from confusion toward clarity.',
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
        <path
          d="M12 19.25s-5.75-3.46-5.75-8.32a3.3 3.3 0 0 1 5.75-2.12 3.3 3.3 0 0 1 5.75 2.12c0 4.86-5.75 8.32-5.75 8.32Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

const statements = [
  'I feel anxious but don’t know why.',
  'I can’t talk about this with family.',
  'I’m tired, but I can’t rest.',
  'I feel stuck in my own thoughts.',
  'I just want someone to understand me.',
];

export function EmotionalHookSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,242,247,0.78),transparent_34%)]" />
      <div className="mx-auto max-w-5xl text-center">
        <p className="mb-5 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
          Emotional hook
        </p>
        <div className="space-y-5 font-display text-3xl font-medium leading-[1.18] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-[3.8rem]">
          <motion.p initial={{ opacity: 0.4 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
            You’ve been holding it in for too long.
          </motion.p>
          <motion.p className="pt-6" whileInView={{ x: [18, 0], opacity: [0, 1] }} viewport={{ once: true }} transition={{ duration: 0.55 }}>
            The overthinking.
          </motion.p>
          <motion.p whileInView={{ x: [-18, 0], opacity: [0, 1] }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.08 }}>
            The silent anxiety.
          </motion.p>
          <motion.p whileInView={{ x: [18, 0], opacity: [0, 1] }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.16 }}>
            The emotional exhaustion you can’t explain to anyone.
          </motion.p>
          <motion.p className="pt-6 text-shehealy-muted" whileInView={{ opacity: [0, 1] }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.22 }}>
            On the outside, everything looks fine.
          </motion.p>
          <motion.p whileInView={{ opacity: [0, 1], y: [18, 0] }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.28 }}>
            But inside, it feels overwhelming.
          </motion.p>
          <motion.p className="pt-6" whileInView={{ opacity: [0, 1] }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.34 }}>
            And the hardest part?
          </motion.p>
          <motion.p
            className="text-shehealy-lilac-500"
            whileInView={{ opacity: [0, 1], scale: [0.96, 1] }}
            viewport={{ once: true }}
            transition={{ duration: 0.65, delay: 0.4 }}
          >
            Not knowing who will truly understand.
          </motion.p>
          <motion.p whileInView={{ opacity: [0, 1], y: [14, 0] }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.46 }}>
            That’s where SheHealy comes in.
          </motion.p>
        </div>

        <motion.div
          whileInView={{ opacity: [0, 1], y: [18, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.24 }}
          className="mx-auto mt-12 max-w-3xl rounded-[2rem] border border-white/60 bg-white/68 px-6 py-6 shadow-[0_18px_50px_rgba(114,92,149,0.08)] backdrop-blur-lg sm:px-8"
        >
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
            The first truth
          </p>
          <p className="mt-4 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink sm:text-3xl">
            You do not need a perfectly explained pain to deserve care.
          </p>
        </motion.div>
      </div>
    </SectionReveal>
  );
}

export function WhatSheHealyDoesSection() {
  return (
    <SectionReveal
      as="section"
      className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            What SheHealy does
          </p>
          <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            A Safe Space Built Just for You
          </h2>
          <div className="mt-7 max-w-2xl space-y-5 text-base leading-8 text-shehealy-muted sm:text-lg">
            <p>
              SheHealy is a modern mental health platform designed exclusively for
              women.
            </p>
            <p>
              We connect you with experienced, compassionate doctors who listen
              without judgment and guide you with care.
            </p>
            <p>No awkward conversations.</p>
            <p>No being dismissed.</p>
            <p>No “it’s all in your head.”</p>
            <p className="text-shehealy-ink">
              Just real support from people who truly get it.
            </p>
          </div>
        </div>

        <motion.div
          whileHover={{ y: -6, rotate: -0.5 }}
          transition={{ duration: 0.35 }}
          className="relative min-h-[28rem] overflow-hidden rounded-[2.4rem] border border-white/50 bg-white/70 p-4 shadow-[0_30px_80px_rgba(120,102,158,0.12)] backdrop-blur-xl"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(220,205,255,0.95),transparent_28%),radial-gradient(circle_at_80%_22%,rgba(255,229,241,0.9),transparent_26%),linear-gradient(180deg,rgba(255,255,255,0.78),rgba(248,242,255,0.84))]" />
          <div className="relative grid h-full gap-4 md:grid-cols-2">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="rounded-[1.8rem] bg-white/60 p-6 backdrop-blur-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Feel seen
              </p>
              <p className="mt-4 font-display text-3xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink">
                A gentle start for difficult conversations.
              </p>
            </motion.div>
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="flex flex-col justify-between rounded-[1.8rem] bg-[#f5efff]/80 p-6"
            >
              <motion.div
                animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(174,135,239,0.4),rgba(174,135,239,0.08))] blur-sm"
              />
              <p className="max-w-xs text-sm leading-7 text-shehealy-muted">
                Thoughtful support, calm pacing, and human care designed for
                emotional safety.
              </p>
            </motion.div>
            <div className="md:col-span-2 overflow-hidden rounded-[1.8rem]">
              <motion.img
                whileHover={{ scale: 1.04 }}
                transition={{ duration: 0.5 }}
                src="https://images.pexels.com/photos/6134928/pexels-photo-6134928.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt="Supportive connection"
                className="h-72 w-full object-cover"
              />
            </div>
          </div>
        </motion.div>
      </div>
    </SectionReveal>
  );
}

export function HowItWorksSection() {
  return (
    <SectionReveal
      as="section"
      className="bg-[linear-gradient(180deg,#fffafc_0%,#f8f1fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              How it works
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Getting Help Shouldn’t Be Complicated
            </h2>
          </div>
          <div className="max-w-2xl rounded-[2rem] border border-white/65 bg-white/68 px-6 py-5 shadow-[0_18px_55px_rgba(114,92,149,0.08)] backdrop-blur-xl">
            <p className="text-sm leading-7 text-shehealy-muted">
              The path should feel simple, readable, and reassuring. These three
              steps now behave more like a guided sequence than generic feature cards.
            </p>
          </div>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {steps.map((step, index) => (
            <SectionReveal
              key={step.number}
              delay={0.08 * index}
              className="group relative overflow-hidden rounded-[2.2rem] border border-white/65 bg-white/74 p-8 shadow-[0_22px_65px_rgba(114,92,149,0.08)] backdrop-blur-xl transition duration-300 hover:-translate-y-1"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,rgba(174,135,239,0.85),rgba(247,216,234,0.9))]" />
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 4 + index, repeat: Infinity, ease: 'easeInOut' }}
                className="inline-block text-sm font-semibold uppercase tracking-[0.26em] text-shehealy-lilac-500"
              >
                {step.number}
              </motion.span>
              <h3 className="mt-5 font-display text-3xl font-semibold leading-tight tracking-[-0.04em] text-shehealy-ink">
                {step.title}
              </h3>
              <p className="mt-4 text-base leading-8 text-shehealy-muted">
                {step.description}
              </p>
              <motion.div whileHover={{ x: 4 }} transition={{ duration: 0.2 }}>
                <Link
                  href={step.href}
                  className="mt-6 inline-flex text-sm font-semibold text-shehealy-lilac-500 transition group-hover:text-shehealy-ink"
                >
                  Continue
                </Link>
              </motion.div>
            </SectionReveal>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}

export function TrustSection() {
  const [activeTrustPoint, setActiveTrustPoint] = useState<(typeof trustPoints)[number] | null>(
    null
  );

  useEffect(() => {
    if (!activeTrustPoint) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveTrustPoint(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeTrustPoint]);

  return (
    <>
      <SectionReveal
        as="section"
        className="bg-[linear-gradient(180deg,#f2eaf8_0%,#f7f2fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
          <div className="max-w-xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Trust
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Because You Deserve to Be Heard, Not Judged
            </h2>
            <p className="mt-7 text-base leading-8 text-shehealy-muted sm:text-lg">
              Trust should read like a quiet assurance. This layout frames the proofs
              as a composed set of reasons to feel safe here.
            </p>

            <div className="mt-8 rounded-[2rem] border border-white/65 bg-white/68 p-6 shadow-[0_18px_55px_rgba(114,92,149,0.08)] backdrop-blur-xl">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Quiet promise
              </p>
              <p className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink">
                You will not be dismissed here.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {trustPoints.map((point, index) => (
              <SectionReveal
                key={point.label}
                delay={0.06 * index}
                className="rounded-[1.9rem] border border-white/50 bg-white/72 shadow-[0_14px_40px_rgba(114,92,149,0.08)] backdrop-blur-lg"
              >
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.24 }}
                  onClick={() => setActiveTrustPoint(point)}
                  className="flex h-full w-full cursor-pointer flex-col items-start px-5 py-6 text-left text-shehealy-lilac-500 transition duration-300 hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <motion.div
                    whileHover={{
                      scale: 1.08,
                      rotate: [0, -4, 4, 0],
                      boxShadow: '0 14px 30px rgba(174, 135, 239, 0.22)',
                    }}
                    transition={{ duration: 0.35 }}
                    className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-shehealy-lilac-100 text-current shadow-sm"
                  >
                    {point.icon}
                  </motion.div>
                  <p className="text-sm font-semibold leading-7 text-shehealy-ink">
                    {point.label}
                  </p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-500">
                    Tap to explore
                  </p>
                </motion.button>
              </SectionReveal>
            ))}
          </div>
        </div>
      </SectionReveal>

      <AnimatePresence>
        {activeTrustPoint ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(32,24,44,0.46)] px-4 py-8 backdrop-blur-md"
            onClick={() => setActiveTrustPoint(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="trust-modal-title"
              className="relative w-full max-w-2xl overflow-hidden rounded-[2.3rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(248,240,252,0.94))] shadow-[0_28px_90px_rgba(49,41,63,0.24)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,232,241,0.8),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(221,205,255,0.72),transparent_30%)]" />
              <div className="relative px-6 py-6 sm:px-8 sm:py-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                      Trust detail
                    </p>
                    <h3
                      id="trust-modal-title"
                      className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-4xl"
                    >
                      {activeTrustPoint.modalTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTrustPoint(null)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/75 text-shehealy-ink shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                    aria-label="Close trust detail"
                  >
                    <span className="text-xl leading-none">×</span>
                  </button>
                </div>

                <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
                  {activeTrustPoint.modalBody}
                </p>

                <div className="mt-8 space-y-3">
                  {activeTrustPoint.modalHighlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="rounded-[1.4rem] border border-white/65 bg-white/62 px-4 py-4 shadow-sm backdrop-blur-md"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-shehealy-lilac-400" />
                        <p className="text-sm leading-7 text-shehealy-muted sm:text-base">
                          {highlight}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-6 text-shehealy-muted">
                    This is how SheHealy turns reassurance into something people can
                    actually feel while they browse.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTrustPoint(null)}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-shehealy-ink px-5 text-sm font-semibold text-white transition duration-300 hover:bg-[#241b32]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

export function RelatabilitySection() {
  return (
    <SectionReveal
      as="section"
      className="px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-5xl text-center">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
          Relatability
        </p>
        <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
          If This Sounds Like You, You’re Not Alone
        </h2>

        <div className="mt-12 space-y-5">
          {statements.map((statement, index) => (
            <SectionReveal
              key={statement}
              delay={0.05 * index}
              className="font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-muted sm:text-3xl lg:text-4xl"
            >
              <motion.p whileHover={{ scale: 1.01 }} transition={{ duration: 0.2 }}>
                “{statement}”
              </motion.p>
            </SectionReveal>
          ))}
        </div>

        <motion.p
          whileInView={{ opacity: [0, 1], y: [14, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, delay: 0.2 }}
          className="mt-10 text-lg font-semibold text-shehealy-ink"
        >
          You don’t need to have it all figured out to start.
        </motion.p>
      </div>
    </SectionReveal>
  );
}

export function HumanConnectionSection() {
  return (
    <SectionReveal
      as="section"
      className="bg-[linear-gradient(180deg,#ede5f7_0%,#e8ddf4_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_0.78fr] lg:items-end">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            Human connection
          </p>
          <h2 className="max-w-3xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Real People. Real Conversations. Real Healing.
          </h2>
          <div className="mt-8 max-w-2xl space-y-4 text-base leading-8 text-shehealy-muted sm:text-lg">
            <p>Healing doesn’t happen through advice alone.</p>
            <p>It happens when someone truly listens.</p>
            <p>
              Our doctors don’t just treat symptoms, they understand stories.
              Your story.
            </p>
            <p>And they’re here to walk with you, step by step.</p>
          </div>
        </div>

        <motion.div
          whileInView={{ opacity: [0, 1], x: [30, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2.4rem] bg-[#302740] px-8 py-10 shadow-[0_28px_80px_rgba(49,41,63,0.24)]"
        >
          <motion.p
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.05em] text-white sm:text-4xl lg:text-5xl"
          >
            Your feelings are valid. Your story matters. And you deserve support.
          </motion.p>
        </motion.div>
      </div>
    </SectionReveal>
  );
}

export function FinalCtaSection() {
  return (
    <SectionReveal
      as="section"
      className="px-6 pb-24 pt-10 sm:px-8 lg:px-10 lg:pb-28"
    >
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[2.8rem] border border-white/50 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(249,241,255,0.9))] shadow-[0_24px_80px_rgba(114,92,149,0.12)] backdrop-blur-xl">
        <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="px-8 py-12 sm:px-12">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Final step
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Take the First Step. We’ll Walk the Rest With You.
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-8 text-shehealy-muted sm:text-lg">
              You’ve waited long enough to feel better.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/saheli-session"
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-8 text-base font-semibold text-white shadow-[0_22px_40px_rgba(49,41,63,0.24)] transition duration-300 hover:bg-[#241b32]"
                >
                  Start Now
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -3, scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/auth?next=/patient/doctors&type=patient"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border border-shehealy-line bg-white/80 px-8 text-base font-semibold text-shehealy-ink transition duration-300 hover:bg-white"
                >
                  Talk to an Expert
                </Link>
              </motion.div>
            </div>
          </div>

          <div className="border-t border-white/50 bg-[linear-gradient(180deg,rgba(245,236,251,0.92),rgba(238,229,247,0.96))] px-8 py-12 sm:px-12 lg:border-l lg:border-t-0">
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
              Why it feels different
            </p>
            <div className="mt-5 space-y-4">
              {[
                'A women-first environment designed to feel emotionally safe.',
                'A calmer first step through Saheli before deeper care.',
                'Access to trusted professionals when you are ready.',
              ].map((point) => (
                <div
                  key={point}
                  className="rounded-[1.4rem] border border-white/60 bg-white/56 px-4 py-4 shadow-sm backdrop-blur-md"
                >
                  <p className="text-sm leading-7 text-shehealy-muted">{point}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}

export function MinimalFooter() {
  return (
    <footer className="px-6 pb-12 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-4xl text-center">
        <motion.p
          whileInView={{ opacity: [0, 1], y: [18, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-muted sm:text-3xl"
        >
          Your feelings are valid.
        </motion.p>
        <motion.p
          whileInView={{ opacity: [0, 1], y: [18, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-muted sm:text-3xl"
        >
          Your story matters.
        </motion.p>
        <motion.p
          whileInView={{ opacity: [0, 1], y: [18, 0] }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.16 }}
          className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink sm:text-3xl"
        >
          And you deserve support.
        </motion.p>
      </div>
    </footer>
  );
}
