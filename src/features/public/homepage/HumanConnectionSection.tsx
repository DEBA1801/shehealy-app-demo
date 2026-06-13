'use client';

import { motion } from 'framer-motion';

import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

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
            <p>Our healers don’t just treat symptoms, they understand stories. Your story.</p>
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
