'use client';

import { motion } from 'framer-motion';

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
