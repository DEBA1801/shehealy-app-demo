'use client';

import { motion } from 'framer-motion';

import { relatabilityStatements } from '@/src/features/public/homepage/content';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

export function RelatabilitySection() {
  return (
    <SectionReveal as="section" className="px-6 py-24 sm:px-8 lg:px-10 lg:py-32">
      <div className="mx-auto max-w-5xl text-center">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
          Relatability
        </p>
        <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
          If This Sounds Like You, You’re Not Alone
        </h2>

        <div className="mt-12 space-y-5">
          {relatabilityStatements.map((statement, index) => (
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
