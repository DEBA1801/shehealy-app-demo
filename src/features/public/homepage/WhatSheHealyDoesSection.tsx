'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';

import { homepageEase } from '@/src/features/public/homepage/motion';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

export function WhatSheHealyDoesSection() {
  return (
    <SectionReveal
      as="section"
      id="what-shehealy-does"
      className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            What SheHealy does
          </p>
          <h2 className="max-w-xl font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            A Safe Space Built Just for You
          </h2>
          <div className="mt-7 max-w-2xl space-y-5 text-base leading-8 text-shehealy-muted sm:text-lg">
            <p>SheHealy is a modern mental health platform designed exclusively for women.</p>
            <p>
              We connect you with experienced, compassionate healers who listen without
              judgment and guide you with care.
            </p>
            <p>No awkward conversations.</p>
            <p>No being dismissed.</p>
            <p>No “it’s all in your head.”</p>
            <p className="text-shehealy-ink">Just real support from people who truly get it.</p>
          </div>
        </div>

        <motion.div
          whileHover={{ y: -6, rotate: -0.5 }}
          transition={{ duration: 0.35 }}
          className="relative min-h-[28rem] overflow-hidden rounded-[2.4rem] border border-white/50 bg-white/70 p-4 shadow-[0_30px_80px_rgba(120,102,158,0.12)] backdrop-blur-xl"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(220,205,255,0.95),transparent_28%),radial-gradient(circle_at_80%_22%,rgba(255,229,241,0.9),transparent_26%),linear-gradient(180deg,rgba(255,255,255,0.78),rgba(248,242,255,0.84))]" />
          <div className="relative grid h-full gap-4 md:grid-cols-2">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="rounded-[1.8rem] bg-white/60 p-6 backdrop-blur-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Feel seen
              </p>
              <p className="mt-4 font-display text-3xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink">
                A gentle start for difficult conversations.
              </p>
            </motion.div>
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="flex flex-col justify-between rounded-[1.8rem] bg-[#f5efff]/80 p-6"
            >
              <motion.div
                animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="h-28 w-28 rounded-full bg-[radial-gradient(circle,rgba(174,135,239,0.4),rgba(174,135,239,0.08))] blur-sm"
              />
              <p className="max-w-xs text-sm leading-7 text-shehealy-muted">
                Thoughtful support, calm pacing, and human care designed for emotional
                safety.
              </p>
            </motion.div>
            <div className="md:col-span-2 overflow-hidden rounded-[1.8rem]">
              <motion.div whileHover={{ scale: 1.04 }} transition={{ duration: 0.5, ease: homepageEase }}>
                <Image
                  src="https://images.pexels.com/photos/6134928/pexels-photo-6134928.jpeg?auto=compress&cs=tinysrgb&w=1200"
                  alt="Supportive connection"
                  width={1200}
                  height={720}
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="h-72 w-full object-cover"
                />
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </SectionReveal>
  );
}
