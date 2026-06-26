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

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 items-center justify-items-center opacity-70 grayscale contrast-125">
          {/* Thee Puzzle */}
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6 text-red-500">
              <path d="M12 2v20M2 12h20M12 2a5 5 0 015 5v5a5 5 0 01-5 5M12 12a5 5 0 00-5-5V2a5 5 0 015 5z" />
            </svg>
            <span className="font-display font-bold text-sm tracking-tight text-shehealy-ink">
              Thee Puzzle <span className="block text-[0.55rem] font-medium tracking-normal text-shehealy-muted">Switzerland</span>
            </span>
          </div>

          {/* Startup India */}
          <div className="flex items-center gap-1.5">
            <span className="font-sans font-black text-base italic text-orange-600 tracking-tighter">
              startup<span className="text-blue-700">india</span>
            </span>
            <div className="h-2 w-2 rounded-full bg-green-600" />
          </div>

          {/* AWS Activate */}
          <div className="flex flex-col items-center">
            <span className="font-sans font-extrabold text-sm text-shehealy-ink tracking-tight">
              aws <span className="font-light text-orange-500">activate</span>
            </span>
            <svg className="w-10 h-2 text-orange-500" viewBox="0 0 40 8" fill="currentColor">
              <path d="M2 1c10 4 26 4 36 0-3 2-12 5-18 5S5 3 2 1z" />
            </svg>
          </div>

          {/* Google for Startups */}
          <div className="flex items-center gap-1">
            <span className="font-sans font-bold text-sm text-shehealy-ink">
              <span className="text-blue-500">G</span>
              <span className="text-red-500">o</span>
              <span className="text-yellow-500">o</span>
              <span className="text-blue-500">g</span>
              <span className="text-green-500">l</span>
              <span className="text-red-500">e</span>
              <span className="font-normal text-xs text-shehealy-muted ml-1">for Startups</span>
            </span>
          </div>

          {/* NASSCOM */}
          <div className="font-sans font-black text-lg tracking-tight text-shehealy-ink uppercase">
            nasscom<span className="text-red-500">.</span>
          </div>

          {/* Women's Health */}
          <div className="flex items-center gap-1.5 text-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-shehealy-rose-300">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            <span className="font-display font-semibold text-[0.68rem] leading-none uppercase text-shehealy-ink tracking-tight max-w-[100px]">
              Women&apos;s Health <span className="block text-[0.55rem] font-medium text-shehealy-muted lowercase">organizations</span>
            </span>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
