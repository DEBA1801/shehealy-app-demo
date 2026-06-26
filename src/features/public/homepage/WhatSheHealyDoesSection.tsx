"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const chapters = [
  {
    title: "Emotional Wellbeing",
    description: "Manage stress, anxiety, burnout and emotional overwhelm.",
    image: "/images/services/mega-stress-anxiety.png",
    link: "/auth?type=healie"
  },
  {
    title: "Relationships",
    description: "Build healthier communication, confidence and connection.",
    image: "/images/services/mega-relationship-family.png",
    link: "/auth?type=healie"
  },
  {
    title: "Women's Wellness",
    description: "Support through life transitions, hormonal changes, pregnancy and emotional wellbeing.",
    image: "/images/services/mega-womens-wellbeing.png",
    link: "/auth?type=healie"
  },
  {
    title: "Work & Life Balance",
    description: "Navigate career stress, burnout and daily pressures.",
    image: "/images/services/mega-wellness-programs.png",
    link: "/auth?type=healie"
  },
  {
    title: "Personal Growth",
    description: "Develop self-awareness, resilience and confidence.",
    image: "/images/services/mega-mental-health.png",
    link: "/auth?type=healie"
  },
  {
    title: "Expert Consultations",
    description: "Connect with psychologists and psychiatrists.",
    image: "/images/services/mega-therapy-healing.png",
    link: "/healers"
  }
];

export function WhatSheHealyDoesSection() {
  return (
    <SectionReveal
      as="section"
      id="what-shehealy-does"
      className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            Support Areas
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Support for <span className="text-shehealy-rose-text">Every Chapter</span> of Your Life
          </h2>
          <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
            Care that understands women, in every season of life.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {chapters.map((chapter, index) => (
            <motion.div
              key={chapter.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.08 }}
              whileHover={{ y: -6, scale: 1.01 }}
              className="flex flex-col h-full rounded-[2.2rem] border border-white/60 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.06)] backdrop-blur-xl overflow-hidden transition-all duration-300 group"
            >
              {/* Illustration container */}
              <div className="relative h-44 w-full bg-shehealy-lilac-50 overflow-hidden flex items-center justify-center p-4">
                <div className="relative w-full h-full">
                  <Image
                    src={chapter.image}
                    alt={chapter.title}
                    fill
                    sizes="(min-width: 1200px) 16vw, (min-width: 992px) 33vw, 50vw"
                    className="object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="flex-1 flex flex-col justify-between p-5">
                <div>
                  <h3 className="font-display text-base font-bold text-shehealy-ink leading-tight">
                    {chapter.title}
                  </h3>
                  <p className="mt-3 text-xs leading-relaxed text-shehealy-muted">
                    {chapter.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-shehealy-line-soft">
                  <Link
                    href={chapter.link}
                    className="inline-flex items-center text-xs font-bold text-shehealy-rose-text hover:text-shehealy-lilac-500 transition-colors duration-200"
                  >
                    Learn More <span className="ml-1">→</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}
