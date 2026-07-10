"use client";

import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

export function LogoCloudSection() {
  return (
    <SectionReveal
      as="section"
      className="border-t border-b border-shehealy-line-soft bg-white/40 py-12 px-6 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-7xl">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-muted mb-8">
          Trusted by innovators and organizations
        </p>

        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-8 items-center justify-items-center opacity-70 grayscale contrast-125 sm:grid-cols-3">
          {/* Thee Puzzle */}
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6 text-red-500">
              <path d="M12 2v20M2 12h20M12 2a5 5 0 015 5v5a5 5 0 01-5 5M12 12a5 5 0 00-5-5V2a5 5 0 015 5z" />
            </svg>
            <span className="font-display font-bold text-sm tracking-tight text-shehealy-ink">
              Thee Puzzle <span className="block text-[0.55rem] font-medium tracking-normal text-shehealy-muted">Switzerland</span>
            </span>
          </div>

          {/* DPIIT */}
          <div className="flex items-center gap-2">
            <span className="font-sans text-base font-black tracking-[0.16em] text-shehealy-ink">
              DPIIT
            </span>
            <span className="h-2 w-2 rounded-full bg-orange-500" />
          </div>

          {/* Women's Mental Health */}
          <div className="flex items-center gap-1.5 text-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-shehealy-rose-300">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            <span className="font-display font-semibold text-[0.68rem] leading-none uppercase text-shehealy-ink tracking-tight max-w-[120px]">
              Women&apos;s Mental Health <span className="block text-[0.55rem] font-medium text-shehealy-muted lowercase">organization</span>
            </span>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
