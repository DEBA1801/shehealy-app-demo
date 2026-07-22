"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const chapters = [
  {
    title: "Mental Health & Hormone Tracking",
    description: "Compassionate mental health support with hormone tracking to help you notice patterns in mood, energy, sleep, and your cycle.",
    image: "/images/services/personal_growth.png",
    link: "/services/mental-health"
  },
  {
    title: "Stress & Anxiety Care",
    description: "Evidence-based care for stress management, anxiety relief, and burnout recovery.",
    image: "/images/services/emotional_wellbeing.png",
    link: "/services/stress-anxiety"
  },
  {
    title: "Relationship & Family Support",
    description: "Strengthen bonds through couples therapy, family counseling, and communication skills.",
    image: "/images/services/relationships.png",
    link: "/services/relationship-family"
  },
  {
    title: "Women's Well-being",
    description: "Holistic support for women — from postpartum care to personal growth and confidence.",
    image: "/images/services/womens_wellness.png",
    link: "/services/womens-wellbeing"
  },
  {
    title: "Therapy & Healing",
    description: "CBT, DBT, trauma therapy, grief counseling, and deep emotional healing modalities.",
    image: "/images/services/expert_consultations.png",
    link: "/services/therapy-healing"
  },
  {
    title: "Wellness Programs",
    description: "Group sessions, corporate wellness, workshops, and holistic mind-body programs.",
    image: "/images/services/work_life_balance.png",
    link: "/services/wellness-programs"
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
            <Link
              href={chapter.link}
              key={chapter.title}
              className="group block"
            >
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.7, delay: index * 0.08, ease: [0.21, 0.47, 0.32, 0.98] }}
                whileHover={{ y: -8 }}
                className="relative flex flex-col overflow-hidden rounded-[2.2rem] border border-white/80 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.05)] backdrop-blur-xl transition-all duration-500 ease-out hover:bg-white/85 hover:shadow-[0_24px_55px_rgba(114,92,149,0.12)] hover:border-shehealy-lilac-200/50 h-full"
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.6),transparent_35%),linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.1)_100%)] pointer-events-none" />

                {/* Image container with full bleed and cover crop */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-shehealy-lilac-50/50">
                  <Image
                    src={chapter.image}
                    alt={chapter.title}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    priority={index < 3}
                  />
                  {/* Subtle gradient overlay at the bottom of the image for soft transition */}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white/10 to-transparent pointer-events-none" />
                </div>

                {/* Text container */}
                <div className="flex flex-col flex-grow px-5 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 justify-between">
                  <div>
                    <h3 className="font-display text-lg font-semibold leading-snug text-shehealy-ink sm:text-xl transition-colors duration-300 group-hover:text-shehealy-rose-text">
                      {chapter.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-shehealy-muted">
                      {chapter.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-shehealy-line-soft pt-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-shehealy-rose-text transition-colors duration-250 group-hover:text-shehealy-lilac-500">
                      Learn More
                      <span className="transition-transform duration-250 group-hover:translate-x-1">→</span>
                    </span>
                    <span className="h-1.5 w-1.5 rounded-full bg-shehealy-rose-300/60 transition-all duration-300 group-hover:scale-125 group-hover:bg-shehealy-lilac-400" />
                  </div>
                </div>
              </motion.div>
            </Link>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}
