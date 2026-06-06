"use client";

import Link from "next/link";
import { motion } from "framer-motion";

import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const valuePoints = [
  "A women-first environment designed to feel emotionally safe.",
  "A calmer first step through Eiva before deeper care.",
  "Access to trusted professionals when you are ready.",
];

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
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
              >
                <Link
                  href="/eiva-session"
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-8 text-base font-semibold text-white shadow-[0_22px_40px_rgba(49,41,63,0.24)] transition duration-300 hover:bg-[#241b32]"
                >
                  Start Now
                </Link>
              </motion.div>
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
              >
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
              {valuePoints.map((point) => (
                <div
                  key={point}
                  className="rounded-[1.4rem] border border-white/60 bg-white/56 px-4 py-4 shadow-sm backdrop-blur-md"
                >
                  <p className="text-sm leading-7 text-shehealy-muted">
                    {point}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
