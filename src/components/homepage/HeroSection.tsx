'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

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

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(217,197,255,0.7),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(253,223,243,0.8),transparent_20%),linear-gradient(180deg,#fdfaff_0%,#f9f4ff_45%,#f5effa_100%)]" />
      <div className="absolute left-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-rose-200/60 blur-3xl" />
      <div className="absolute right-[-6rem] top-10 h-72 w-72 rounded-full bg-shehealy-lilac-300/60 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-14 pt-6 sm:px-8 lg:px-10">
        <header className="mb-10 flex flex-col gap-4 rounded-full border border-shehealy-line bg-white/60 px-5 py-4 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/"
            className="font-display text-sm font-bold uppercase tracking-[0.32em] text-shehealy-ink"
          >
            SheHealy
          </Link>

          <nav className="flex flex-wrap gap-4 text-sm font-medium text-shehealy-muted">
            <Link className="transition hover:text-shehealy-ink" href="/auth?type=patient">
              Patient Access
            </Link>
            <Link
              className="transition hover:text-shehealy-ink"
              href="/auth?next=/patient/doctors&type=patient"
            >
              Talk to a Doctor
            </Link>
            <Link className="transition hover:text-shehealy-ink" href="/doctor/auth">
              Doctor Sign In
            </Link>
          </nav>
        </header>

        <div className="grid flex-1 items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10"
          >
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Private. Safe. Judgment-free.
            </p>
            <h1 className="max-w-3xl font-display text-5xl font-semibold leading-[0.95] tracking-[-0.06em] text-shehealy-ink sm:text-6xl lg:text-8xl">
              You Don&apos;t Have to Carry It Alone Anymore
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-shehealy-muted sm:text-lg">
              SheHealy connects women to empathetic, qualified mental health
              experts so you can speak freely, heal deeply, and feel like yourself
              again.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <Link
                href="/auth?next=/patient/doctors&type=patient"
                className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-lilac-500 px-7 text-base font-semibold text-white shadow-[0_22px_40px_rgba(174,135,239,0.32)] transition duration-300 hover:-translate-y-0.5 hover:bg-shehealy-lilac-400"
              >
                Talk to a Doctor
              </Link>
              <Link
                href="/saheli-session"
                className="inline-flex min-h-14 items-center justify-center rounded-full border border-shehealy-line bg-white/80 px-7 text-base font-semibold text-shehealy-ink transition duration-300 hover:-translate-y-0.5 hover:bg-white"
              >
                Start Your Healing Journey
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
            className="relative"
          >
            <div className="relative overflow-hidden rounded-[2rem] border border-white/40 bg-white/55 p-3 shadow-[0_30px_80px_rgba(110,87,145,0.18)] backdrop-blur-xl">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(254,237,246,0.95),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(219,201,255,0.8),transparent_30%)]" />
              <div className="relative overflow-hidden rounded-[1.6rem]">
                <img
                  src="https://images.pexels.com/photos/7447060/pexels-photo-7447060.jpeg?auto=compress&cs=tinysrgb&w=1200"
                  alt="A calm therapy session"
                  className="h-[28rem] w-full object-cover object-center sm:h-[34rem]"
                />
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#f6efff] via-[#f6efff]/50 to-transparent" />
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.28 }}
              className="relative mx-auto -mt-16 w-[92%] rounded-[2rem] border border-white/50 bg-[#2d2340]/84 p-6 shadow-[0_24px_70px_rgba(49,41,63,0.28)] backdrop-blur-xl"
            >
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.26em] text-shehealy-rose-100">
                Choose your way in
              </p>
              <div className="space-y-3">
                {entryLinks.map((link) => (
                  <Link
                    key={link.label}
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
                ))}
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
