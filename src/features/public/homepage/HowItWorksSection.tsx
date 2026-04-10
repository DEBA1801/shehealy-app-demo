'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

import { homepageSteps } from '@/src/features/public/homepage/content';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

export function HowItWorksSection() {
  return (
    <SectionReveal
      as="section"
      id="how-it-works"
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
              The path should feel simple, readable, and reassuring. These three steps
              now behave more like a guided sequence than generic feature cards.
            </p>
          </div>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {homepageSteps.map((step, index) => (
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
              <p className="mt-4 text-base leading-8 text-shehealy-muted">{step.description}</p>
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
