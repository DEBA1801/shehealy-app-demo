"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

export function ProverbSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden w-full border-t border-[#eadfeb] bg-[linear-gradient(135deg,rgba(255,243,248,0.95),rgba(247,239,255,0.95))] py-20 px-6 sm:px-8 lg:px-10 shadow-[0_24px_80px_rgba(114,92,149,0.06)]"
    >
      <div className="mx-auto max-w-7xl relative">
        <div className="grid gap-8 lg:grid-cols-[0.25fr_1.5fr_0.25fr] items-center justify-items-center relative z-10">
          {/* Mascot Image */}
          <div className="relative w-28 h-28 hidden lg:block shrink-0">
            <Image
              src="/images/eiva/eiva.png"
              alt="EIVA Mascot"
              fill
              className="object-contain"
            />
          </div>

          {/* Quote and Buttons */}
          <div className="text-center max-w-3xl">
            <p className="font-display text-xl sm:text-2xl font-medium leading-relaxed italic text-shehealy-ink text-pretty">
              “Healing is a daily event. You can&apos;t &apos;go somewhere&apos; to be healed; you must go inward to be healed. This means a daily commitment to doing the work. Small and consistent choices are the path to deep transformation.”
            </p>
            <p className="mt-4 text-base font-bold text-shehealy-rose-text uppercase tracking-wider text-balance">
              — Dr. Nicole LePera (Holistic Psychologist)
            </p>

            <div className="mt-8 flex flex-wrap gap-4 justify-center">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/eiva-session"
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-shehealy-rose-300 px-6 text-sm font-semibold text-shehealy-rose-text shadow-sm transition hover:bg-shehealy-rose-200"
                >
                  Talk to EIVA
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/auth?type=healie"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-shehealy-line bg-white/80 px-6 text-sm font-semibold text-shehealy-ink transition hover:bg-white"
                >
                  Start Your Healing Journey
                </Link>
              </motion.div>
            </div>
          </div>

          {/* Meditating Woman Image */}
          <div className="relative w-28 h-28 hidden lg:block shrink-0 rounded-full overflow-hidden border border-white/60 bg-white/40 shadow-sm">
            <Image
              src="/images/meditating_woman.png"
              alt="Meditating Woman"
              fill
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
