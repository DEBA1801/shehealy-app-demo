"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const chapters = [
  {
    title: "Emotional Wellbeing",
    description: "Manage stress, anxiety, burnout and emotional overwhelm.",
    image: "/images/services/emotional_wellbeing.png",
    link: "/auth?type=healie"
  },
  {
    title: "Relationships",
    description: "Build healthier communication, confidence and connection.",
    image: "/images/services/relationships.png",
    link: "/auth?type=healie"
  },
  {
    title: "Women's Wellness",
    description: "Support through life transitions, hormonal changes, pregnancy and emotional wellbeing.",
    image: "/images/services/womens_wellness.png",
    link: "/auth?type=healie"
  },
  {
    title: "Work & Life Balance",
    description: "Navigate career stress, burnout and daily pressures.",
    image: "/images/services/work_life_balance.png",
    link: "/auth?type=healie"
  },
  {
    title: "Personal Growth",
    description: "Develop self-awareness, resilience and confidence.",
    image: "/images/services/personal_growth.png",
    link: "/auth?type=healie"
  },
  {
    title: "Expert Consultations",
    description: "Connect with psychologists and psychiatrists.",
    image: "/images/services/expert_consultations.png",
    link: "/healers"
  }
];

export function WhatSheHealyDoesSection() {
  return (
    <SectionReveal
      as="section"
      id="what-shehealy-does"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#fbf8ff_0%,#f4edf9_100%)] px-6 py-20 sm:px-8 lg:px-10 lg:py-28"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-64 w-64 rounded-full bg-shehealy-rose-200/30 blur-3xl" />
        <div className="absolute -right-20 top-24 h-72 w-72 rounded-full bg-shehealy-lilac-300/30 blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl bg-transparent">
        <div className="relative mx-auto mb-16 max-w-3xl lg:max-w-4xl xl:max-w-5xl text-center">
          <motion.span
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-block px-4 py-1.5 mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-shehealy-lilac-500 bg-shehealy-lilac-50/80 border border-shehealy-lilac-100/50 rounded-full shadow-[0_2px_10px_rgba(174,135,239,0.04)]"
          >
            Support Areas
          </motion.span>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="font-display text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-shehealy-ink sm:text-5xl lg:text-6xl lg:whitespace-nowrap"
          >
            Support for <span className="relative inline-block text-shehealy-rose-text after:absolute after:bottom-1 after:left-0 after:h-[6px] after:w-full after:bg-shehealy-rose-100/60 after:-z-10">Every Chapter</span> of Your Life
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg"
          >
            Care that understands women, in every season of life.
          </motion.p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {chapters.map((chapter, index) => (
            <motion.div
              key={chapter.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.7, delay: index * 0.08, ease: [0.21, 0.47, 0.32, 0.98] }}
              className="relative flex flex-col overflow-hidden rounded-[2.2rem] border border-white/80 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.05)] backdrop-blur-xl"
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.6),transparent_35%),linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.1)_100%)] pointer-events-none" />

              {/* Image container with full bleed and cover crop */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-shehealy-lilac-50/50">
                <Image
                  src={chapter.image}
                  alt={chapter.title}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                  className="object-cover object-center"
                  priority={index < 3}
                />
                {/* Subtle gradient overlay at the bottom of the image for soft transition */}
                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white/10 to-transparent pointer-events-none" />
              </div>

              {/* Text container */}
              <div className="flex flex-col px-5 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
                <h3 className="font-display text-lg font-semibold leading-snug text-shehealy-ink sm:text-xl">
                  {chapter.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-shehealy-muted">
                  {chapter.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}
