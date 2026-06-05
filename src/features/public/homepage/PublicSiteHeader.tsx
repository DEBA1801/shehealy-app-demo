'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useState } from 'react';

type PublicSiteHeaderProps = {
  navLinks?: { label: string; href: string }[];
  currentPath?: string;
};

const defaultNavLinks = [
  { label: 'About', href: '/about' },
  { label: 'Patient Access', href: '/auth?type=patient' },
  { label: 'Talk to a Doctor', href: '/auth?next=/patient/doctors&type=patient' },
  { label: 'Doctor Sign In', href: '/doctor/auth' },
];

export function PublicSiteHeader({
  navLinks = defaultNavLinks,
  currentPath,
}: PublicSiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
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
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/80 text-shehealy-ink shadow-sm backdrop-blur md:hidden"
          onClick={() => setMobileMenuOpen((value) => !value)}
        >
          <span className="sr-only">Toggle navigation</span>
          <span className="relative block h-4 w-5">
            <span
              className={`absolute left-0 top-0 h-[2px] w-5 rounded-full bg-current transition ${
                mobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
              }`.trim()}
            />
            <span
              className={`absolute left-0 top-[7px] h-[2px] w-5 rounded-full bg-current transition ${
                mobileMenuOpen ? 'opacity-0' : 'opacity-100'
              }`.trim()}
            />
            <span
              className={`absolute left-0 top-[14px] h-[2px] w-5 rounded-full bg-current transition ${
                mobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
              }`.trim()}
            />
          </span>
        </button>

        <nav className="hidden items-center gap-2 md:flex">
          {navLinks.map((link) => {
            const isCurrent = currentPath === link.href;

            return (
              <Link
                key={link.label}
                href={link.href}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  isCurrent
                    ? 'bg-white text-shehealy-ink shadow-sm'
                    : 'text-shehealy-muted hover:bg-white/75 hover:text-shehealy-ink'
                }`.trim()}
                aria-current={isCurrent ? 'page' : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <motion.div
        initial={false}
        animate={mobileMenuOpen ? 'open' : 'closed'}
        variants={{
          open: { height: 'auto', opacity: 1, marginTop: 20 },
          closed: { height: 0, opacity: 0, marginTop: 0 },
        }}
        className="overflow-hidden md:hidden"
      >
        <nav className="flex flex-col gap-2 border-t border-white/60 pt-4">
          {navLinks.map((link, index) => {
            const isCurrent = currentPath === link.href;

            return (
              <motion.div
                key={link.label}
                initial={false}
                animate={
                  mobileMenuOpen
                    ? { opacity: 1, y: 0, transition: { delay: 0.05 + index * 0.03 } }
                    : { opacity: 0, y: -8 }
                }
              >
                <Link
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`block rounded-[1rem] px-4 py-3 text-sm font-semibold transition ${
                    isCurrent
                      ? 'bg-white/80 text-shehealy-ink shadow-sm'
                      : 'text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink'
                  }`.trim()}
                >
                  {link.label}
                </Link>
              </motion.div>
            );
          })}
        </nav>
      </motion.div>
    </header>
  );
}

export const publicHomepageNavLinks = [
  { label: 'About', href: '/about' },
  { label: 'Patient Access', href: '/auth?type=patient' },
  { label: 'Talk to a Doctor', href: '/auth?next=/patient/doctors&type=patient' },
  { label: 'Doctor Sign In', href: '/doctor/auth' },
] as const;

export const publicMarketingNavLinks = [
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Eiva', href: '/eiva' },
  { label: 'About', href: '/about' },
  { label: 'Patient Access', href: '/auth?type=patient' },
  { label: 'Talk to a Doctor', href: '/auth?next=/patient/doctors&type=patient' },
  { label: 'Doctor Sign In', href: '/doctor/auth' },
] as const;
