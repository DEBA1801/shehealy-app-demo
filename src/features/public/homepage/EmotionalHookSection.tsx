"use client";

import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

function LeafDivider() {
  return (
    <svg
      viewBox="0 0 24 48"
      fill="currentColor"
      className="h-12 w-8 text-shehealy-rose-text/70 shrink-0"
      aria-hidden="true"
    >
      {/* Vertical stem */}
      <rect x="11.5" y="4" width="1" height="40" rx="0.5" />
      {/* Top leaf */}
      <path d="M12 2c-1.5 1.5-2.5 3.5-2.5 5.5s1 4 2.5 4.5c1.5-0.5 2.5-2.5 2.5-4.5s-1-4-2.5-5.5z" />
      {/* Upper Left leaf */}
      <path d="M11 15c-2-1-4.5-1.5-6.5-0.5s-2.5 3 0 4.5c2.5 1.5 5.5 0.5 6.5-0.5z" />
      {/* Upper Right leaf */}
      <path d="M13 15c2-1 4.5-1.5 6.5-0.5s2.5 3 0 4.5c-2.5 1.5-5.5 0.5-6.5-0.5z" />
      {/* Lower Left leaf */}
      <path d="M11 28c-2-1-4.5-1.5-6.5-0.5s-2.5 3 0 4.5c2.5 1.5 5.5 0.5 6.5-0.5z" />
      {/* Lower Right leaf */}
      <path d="M13 28c2-1 4.5-1.5 6.5-0.5s2.5 3 0 4.5c-2.5 1.5-5.5 0.5-6.5-0.5z" />
    </svg>
  );
}

export function EmotionalHookSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-12 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2.5rem] md:rounded-full border-[1.5px] border-shehealy-rose-border bg-[#fffdfd] px-8 py-10 md:py-12 md:px-16 shadow-[0_20px_50px_rgba(114,92,149,0.04)] backdrop-blur-md flex flex-col md:flex-row items-center justify-between gap-8 md:gap-4"
        >
          {/* Column 1: The Emotional Load */}
          <div className="flex-1 text-center max-w-sm">
            <h3 className="font-display text-xl font-bold text-shehealy-rose-text">
              The Emotional Load
            </h3>
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-bold">76% of women</strong> report experiencing stress that impacts their physical and emotional wellbeing.
            </p>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              Modern women often balance careers, relationships, family responsibilities, and personal expectations—leaving little time for themselves.
            </p>
          </div>

          {/* Divider 1 */}
          <div className="hidden md:block">
            <LeafDivider />
          </div>
          <div className="md:hidden w-full border-t border-shehealy-rose-border/30 my-2" />

          {/* Column 2: The Support Gap */}
          <div className="flex-1 text-center max-w-sm">
            <h3 className="font-display text-xl font-bold text-shehealy-rose-text">
              The Support Gap
            </h3>
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-bold">Nearly 60% of women</strong> say they need more emotional support than they currently receive.
            </p>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              Many women struggle silently because support can feel inaccessible, intimidating, or unavailable when they need it most.
            </p>
          </div>

          {/* Divider 2 */}
          <div className="hidden md:block">
            <LeafDivider />
          </div>
          <div className="md:hidden w-full border-t border-shehealy-rose-border/30 my-2" />

          {/* Column 3: The Burnout Reality */}
          <div className="flex-1 text-center max-w-sm">
            <h3 className="font-display text-xl font-bold text-shehealy-rose-text">
              The Burnout Reality
            </h3>
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-bold">Women</strong> are significantly more likely than men to report feeling <strong className="text-shehealy-ink font-bold">burned out and emotionally exhausted</strong>.
            </p>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              Persistent stress can affect confidence, sleep, relationships, productivity, and overall wellbeing.
            </p>
          </div>
        </motion.div>
      </div>
    </SectionReveal>
  );
}
