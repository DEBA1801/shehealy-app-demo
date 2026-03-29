'use client';

import Link from 'next/link';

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
  'Women-first approach',
  'Verified professionals',
  '100% private',
  'Comfortable experience',
  'Covers anxiety, stress, relationships, burnout',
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
      className="px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-5xl text-center">
        <p className="mb-5 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
          Emotional hook
        </p>
        <div className="space-y-5 font-display text-3xl font-medium leading-[1.22] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
          <p>You’ve been holding it in for too long.</p>
          <p className="pt-6">The overthinking.</p>
          <p>The silent anxiety.</p>
          <p>The emotional exhaustion you can’t explain to anyone.</p>
          <p className="pt-6 text-shehealy-muted">
            On the outside, everything looks fine.
          </p>
          <p>But inside, it feels overwhelming.</p>
          <p className="pt-6">And the hardest part?</p>
          <p className="text-shehealy-lilac-500">
            Not knowing who will truly understand.
          </p>
          <p>That’s where SheHealy comes in.</p>
        </div>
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

        <div className="relative min-h-[28rem] overflow-hidden rounded-[2.4rem] border border-white/50 bg-white/70 p-4 shadow-[0_30px_80px_rgba(120,102,158,0.12)] backdrop-blur-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(220,205,255,0.95),transparent_28%),radial-gradient(circle_at_80%_22%,rgba(255,229,241,0.9),transparent_26%),linear-gradient(180deg,rgba(255,255,255,0.78),rgba(248,242,255,0.84))]" />
          <div className="relative grid h-full gap-4 md:grid-cols-2">
            <div className="rounded-[1.8rem] bg-white/60 p-6 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Feel seen
              </p>
              <p className="mt-4 font-display text-3xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink">
                A gentle start for difficult conversations.
              </p>
            </div>
            <div className="flex flex-col justify-between rounded-[1.8rem] bg-[#f5efff]/80 p-6">
              <div className="h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(174,135,239,0.4),rgba(174,135,239,0.08))] blur-sm" />
              <p className="max-w-xs text-sm leading-7 text-shehealy-muted">
                Thoughtful support, calm pacing, and human care designed for
                emotional safety.
              </p>
            </div>
            <div className="md:col-span-2 overflow-hidden rounded-[1.8rem]">
              <img
                src="https://images.pexels.com/photos/6134928/pexels-photo-6134928.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt="Supportive connection"
                className="h-72 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}

export function HowItWorksSection() {
  return (
    <SectionReveal
      as="section"
      className="px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            How it works
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Getting Help Shouldn’t Be Complicated
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {steps.map((step, index) => (
            <SectionReveal
              key={step.number}
              delay={0.08 * index}
              className="group rounded-[2rem] border border-shehealy-line bg-white/70 p-8 shadow-[0_18px_60px_rgba(114,92,149,0.08)] backdrop-blur-lg transition duration-300 hover:-translate-y-1"
            >
              <span className="text-sm font-semibold uppercase tracking-[0.26em] text-shehealy-lilac-500">
                {step.number}
              </span>
              <h3 className="mt-5 font-display text-3xl font-semibold leading-tight tracking-[-0.04em] text-shehealy-ink">
                {step.title}
              </h3>
              <p className="mt-4 text-base leading-8 text-shehealy-muted">
                {step.description}
              </p>
              <Link
                href={step.href}
                className="mt-6 inline-flex text-sm font-semibold text-shehealy-lilac-500 transition group-hover:text-shehealy-ink"
              >
                Continue
              </Link>
            </SectionReveal>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}

export function TrustSection() {
  return (
    <SectionReveal
      as="section"
      className="bg-[linear-gradient(180deg,#f5eefb_0%,#f8f4fc_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            Trust
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Because You Deserve to Be Heard, Not Judged
          </h2>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {trustPoints.map((point, index) => (
            <SectionReveal
              key={point}
              delay={0.06 * index}
              className="rounded-[1.8rem] border border-white/50 bg-white/70 px-5 py-6 shadow-[0_14px_40px_rgba(114,92,149,0.08)] backdrop-blur-lg"
            >
              <p className="text-sm font-semibold leading-7 text-shehealy-ink">
                {point}
              </p>
            </SectionReveal>
          ))}
        </div>
      </div>
    </SectionReveal>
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
              <p>“{statement}”</p>
            </SectionReveal>
          ))}
        </div>

        <p className="mt-10 text-lg font-semibold text-shehealy-ink">
          You don’t need to have it all figured out to start.
        </p>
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

        <div className="rounded-[2.4rem] bg-[#302740] px-8 py-10 shadow-[0_28px_80px_rgba(49,41,63,0.24)]">
          <p className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.05em] text-white sm:text-4xl lg:text-5xl">
            Your feelings are valid. Your story matters. And you deserve support.
          </p>
        </div>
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
      <div className="mx-auto max-w-5xl rounded-[2.6rem] border border-white/50 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(249,241,255,0.9))] px-8 py-12 text-center shadow-[0_24px_80px_rgba(114,92,149,0.12)] backdrop-blur-xl sm:px-12">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
          Final step
        </p>
        <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
          Take the First Step. We’ll Walk the Rest With You.
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-shehealy-muted sm:text-lg">
          You’ve waited long enough to feel better.
        </p>

        <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
          <Link
            href="/saheli-session"
            className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-lilac-500 px-8 text-base font-semibold text-white shadow-[0_22px_40px_rgba(174,135,239,0.32)] transition duration-300 hover:-translate-y-0.5 hover:bg-shehealy-lilac-400"
          >
            Start Now
          </Link>
          <Link
            href="/auth?next=/patient/doctors&type=patient"
            className="inline-flex min-h-14 items-center justify-center rounded-full border border-shehealy-line bg-white/80 px-8 text-base font-semibold text-shehealy-ink transition duration-300 hover:-translate-y-0.5 hover:bg-white"
          >
            Talk to an Expert
          </Link>
        </div>
      </div>
    </SectionReveal>
  );
}

export function MinimalFooter() {
  return (
    <footer className="px-6 pb-12 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-4xl text-center">
        <p className="font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-muted sm:text-3xl">
          Your feelings are valid.
        </p>
        <p className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-muted sm:text-3xl">
          Your story matters.
        </p>
        <p className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink sm:text-3xl">
          And you deserve support.
        </p>
      </div>
    </footer>
  );
}
