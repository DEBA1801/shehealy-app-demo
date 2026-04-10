'use client';

import { motion } from 'framer-motion';

import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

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
