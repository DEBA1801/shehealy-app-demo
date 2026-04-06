'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useState } from 'react';

const entryLinks = [
  {
    label: 'Talk to a Doctor',
    detail: 'Meet the right expert and continue with guided care.',
    href: '/auth?next=/patient/doctors&type=patient',
  },
  {
    label: 'Start Your Healing Journey',
    detail: 'Begin privately with Saheli and take the first emotional step.',
    href: '/saheli-session',
  },
  {
    label: 'Doctor Sign In',
    detail: 'For professionals managing consultations and patient care.',
    href: '/doctor/auth',
  },
];

const navLinks = [
  {
    label: 'About',
    href: '/about',
  },
  {
    label: 'Patient Access',
    href: '/auth?type=patient',
  },
  {
    label: 'Talk to a Doctor',
    href: '/auth?next=/patient/doctors&type=patient',
  },
  {
    label: 'Doctor Sign In',
    href: '/doctor/auth',
  },
];

const heroContentVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.08,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export function HeroSection() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.95),transparent_24%),radial-gradient(circle_at_82%_16%,rgba(223,204,255,0.68),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#fbf4fb_46%,#f2e8f7_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.26)_40%,rgba(255,255,255,0)_100%)] opacity-70" />
      <motion.div
        animate={{ y: [0, -18, 0], x: [0, 10, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-rose-200/60 blur-3xl"
      />
      <motion.div
        animate={{ y: [0, 20, 0], x: [0, -12, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute right-[-6rem] top-10 h-72 w-72 rounded-full bg-shehealy-lilac-300/60 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-14 left-1/3 h-44 w-44 rounded-full bg-shehealy-lilac-200/70 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-14 pt-6 sm:px-8 lg:px-10">
        <header className="mb-10 rounded-[1.8rem] border border-white/65 bg-white/62 px-5 py-4 shadow-[0_16px_45px_rgba(109,87,146,0.08)] backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="font-display text-sm font-bold uppercase tracking-[0.32em] text-shehealy-ink"
            >
              SheHealy
            </Link>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-shehealy-line bg-white/80 text-shehealy-ink transition hover:bg-white lg:hidden"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span className="relative h-4 w-5">
                <span
                  className={`absolute left-0 top-0 h-0.5 w-5 rounded-full bg-current transition duration-300 ${
                    mobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`absolute left-0 top-[7px] h-0.5 w-5 rounded-full bg-current transition duration-300 ${
                    mobileMenuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`absolute left-0 top-[14px] h-0.5 w-5 rounded-full bg-current transition duration-300 ${
                    mobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>

            <nav className="hidden flex-wrap items-center gap-2 text-sm font-medium text-shehealy-muted lg:flex">
              {navLinks.map((link) => (
                <motion.div key={link.label} whileHover={{ y: -2 }}>
                  <Link
                    className="rounded-full px-4 py-2 transition hover:bg-white/70 hover:text-shehealy-ink"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
          </div>

          <motion.div
            initial={false}
            animate={
              mobileMenuOpen
                ? { height: 'auto', opacity: 1, marginTop: 16 }
                : { height: 0, opacity: 0, marginTop: 0 }
            }
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden lg:hidden"
          >
            <nav className="grid gap-2 rounded-[1.5rem] border border-white/70 bg-white/80 p-3 shadow-[0_18px_50px_rgba(114,92,149,0.08)]">
              {navLinks.map((link, index) => (
                <motion.div
                  key={link.label}
                  initial={false}
                  animate={
                    mobileMenuOpen
                      ? { opacity: 1, x: 0 }
                      : { opacity: 0, x: -10 }
                  }
                  transition={{ duration: 0.2, delay: index * 0.03 }}
                >
                  <Link
                    className="block rounded-[1rem] px-4 py-3 text-sm font-semibold text-shehealy-muted transition hover:bg-shehealy-lilac-100 hover:text-shehealy-ink"
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>
          </motion.div>
        </header>

        <div className="grid flex-1 items-center gap-12 lg:grid-cols-[1.03fr_0.97fr] lg:gap-18">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={heroContentVariants}
            className="relative z-10"
          >
            <motion.div
              variants={heroItemVariants}
              className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/72 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500 shadow-sm backdrop-blur-md"
            >
              <span className="h-2 w-2 rounded-full bg-shehealy-lilac-400" />
              Women-first mental wellness
            </motion.div>
            <motion.p
              variants={heroItemVariants}
              className="mb-5 mt-6 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500"
            >
              Private. Safe. Judgment-free.
            </motion.p>
            <motion.h1
              variants={heroItemVariants}
              className="max-w-4xl font-display text-5xl font-semibold leading-[0.9] tracking-[-0.07em] text-shehealy-ink sm:text-6xl lg:text-[5.4rem]"
            >
              You Don&apos;t Have to Carry It Alone Anymore
            </motion.h1>
            <motion.p
              variants={heroItemVariants}
              className="mt-8 max-w-2xl text-base leading-8 text-shehealy-muted sm:text-lg"
            >
              SheHealy connects women to empathetic, qualified mental health
              experts so you can speak freely, heal deeply, and feel like yourself
              again.
            </motion.p>

            <motion.div
              variants={heroItemVariants}
              className="mt-10 flex flex-col gap-4 sm:flex-row"
            >
              <motion.div whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/auth?next=/patient/doctors&type=patient"
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_22px_40px_rgba(49,41,63,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32]"
                >
                  Talk to a Doctor
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/saheli-session"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/70 bg-white/82 px-7 text-base font-semibold text-shehealy-ink shadow-[0_10px_28px_rgba(114,92,149,0.08)] transition duration-300 hover:-translate-y-0.5 hover:bg-white"
                >
                  Start Your Healing Journey
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              variants={heroItemVariants}
              className="mt-10 grid max-w-2xl gap-3 sm:grid-cols-3"
            >
              {[
                ['Compassion-led', 'Feel emotionally safe from the first step.'],
                ['Expert guided', 'Move toward trusted support when ready.'],
                ['Calm and private', 'Take your time without pressure or judgment.'],
              ].map(([tag, detail], index) => (
                <motion.div
                  key={tag}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.55 + index * 0.08, duration: 0.5 }}
                  className="rounded-[1.4rem] border border-white/70 bg-white/62 px-4 py-4 shadow-[0_14px_36px_rgba(114,92,149,0.08)] backdrop-blur-lg"
                >
                  <p className="text-sm font-semibold text-shehealy-ink">{tag}</p>
                  <p className="mt-1 text-sm leading-6 text-shehealy-muted">{detail}</p>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
            className="relative"
          >
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              className="relative overflow-hidden rounded-[2.4rem] border border-white/50 bg-white/58 p-3 shadow-[0_34px_95px_rgba(110,87,145,0.18)] backdrop-blur-xl"
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(254,237,246,0.95),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(219,201,255,0.8),transparent_30%)]" />
              <div className="relative overflow-hidden rounded-[1.9rem]">
                <motion.img
                  initial={{ scale: 1.08 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  src="https://images.pexels.com/photos/7447060/pexels-photo-7447060.jpeg?auto=compress&cs=tinysrgb&w=1200"
                  alt="A calm therapy session"
                  className="h-[28rem] w-full object-cover object-center sm:h-[34rem]"
                />
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#f6efff] via-[#f6efff]/55 to-transparent" />
                <div className="absolute left-5 top-5 rounded-full border border-white/65 bg-white/72 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-shehealy-lilac-500 shadow-sm backdrop-blur-md">
                  Confidential and gentle
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.28 }}
              className="relative mx-auto -mt-18 w-[92%] rounded-[2.1rem] border border-white/50 bg-[#2d2340]/88 p-6 shadow-[0_28px_80px_rgba(49,41,63,0.28)] backdrop-blur-xl"
            >
              <div className="mb-4 flex items-center justify-between gap-4">
                <p className="text-xs font-semibold uppercase tracking-[0.26em] text-shehealy-rose-100">
                Choose your way in
                </p>
                <span className="rounded-full border border-white/12 bg-white/8 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-white/70">
                  Editorial entry points
                </span>
              </div>
              <div className="space-y-3">
                {entryLinks.map((link, index) => (
                  <motion.div
                    key={link.label}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.45 + index * 0.08, duration: 0.5 }}
                    whileHover={{ x: 4 }}
                  >
                    <Link
                      href={link.href}
                      className="block rounded-[1.4rem] border border-white/10 bg-white/6 px-4 py-4 transition duration-300 hover:bg-white/10"
                    >
                      <span className="block text-base font-semibold text-white">
                        {link.label}
                      </span>
                      <span className="mt-1 block text-sm leading-6 text-white/72">
                        {link.detail}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
