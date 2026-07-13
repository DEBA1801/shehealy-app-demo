'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';

import { getClientSession } from '@/src/shared/lib/clientSession';

type AuthState =
  | { status: 'unknown' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; role: 'healie' | 'healer'; dashboardHref: string };

export type ServiceChild = {
  label: string;
  href: string;
  description: string;
  image: string;
};

export type NavLink = {
  label: string;
  href?: string;
  children?: readonly (ServiceChild | { label: string; href: string })[];
};

type PublicSiteHeaderProps = {
  navLinks?: readonly NavLink[];
  currentPath?: string;
  forcePublicNav?: boolean;
};

/* ── Rich service data shared by all nav arrays ───────────────────────── */

const servicesChildren: ServiceChild[] = [
  {
    label: 'Mental Health Support',
    href: '/services/mental-health',
    description: 'Compassionate support for depression, emotional well-being, and building inner resilience.',
    image: '/images/services/mega-mental-health.png',
  },
  {
    label: 'Stress & Anxiety Care',
    href: '/services/stress-anxiety',
    description: 'Evidence-based care for stress management, anxiety relief, and burnout recovery.',
    image: '/images/services/mega-stress-anxiety.png',
  },
  {
    label: 'Relationship & Family Support',
    href: '/services/relationship-family',
    description: 'Strengthen bonds through couples therapy, family counseling, and communication skills.',
    image: '/images/services/mega-relationship-family.png',
  },
  {
    label: "Women's Well-being",
    href: '/services/womens-wellbeing',
    description: 'Holistic support for women — from postpartum care to personal growth and confidence.',
    image: '/images/services/mega-womens-wellbeing.png',
  },
  {
    label: 'Therapy & Healing',
    href: '/services/therapy-healing',
    description: 'CBT, DBT, trauma therapy, grief counseling, and deep emotional healing modalities.',
    image: '/images/services/mega-therapy-healing.png',
  },
  {
    label: 'Wellness Programs',
    href: '/services/wellness-programs',
    description: 'Group sessions, corporate wellness, workshops, and holistic mind-body programs.',
    image: '/images/services/mega-wellness-programs.png',
  },
];

const contactChildren = [
  { label: 'Contact Us', href: '/contact' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Terms & Conditions', href: '/terms-and-conditions' },
  { label: 'Terms of Use', href: '/term-of-use' },
  { label: 'Refund Policy', href: '/refund-policy' },
] as const;

const defaultNavLinks: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Eiva', href: '/eiva' },
  { label: 'Services', children: servicesChildren },
  { label: 'Our Healers', href: '/healers' },
  { label: 'Contact', children: contactChildren },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
];

const authenticatedNavLinks: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Eiva', href: '/eiva' },
  { label: 'Services', children: servicesChildren },
  { label: 'Our Healers', href: '/healers' },
  { label: 'Contact', children: contactChildren },
];

function resolveRoleFromSession(session: {
  user: { user_metadata?: Record<string, unknown> | null };
}): 'healie' | 'healer' {
  const role = session.user.user_metadata?.role;
  return role === 'healer' ? 'healer' : 'healie';
}

/* ── Mega-menu animation variants ──────────────────────────────────── */

const megaMenuVariants = {
  hidden: {
    opacity: 0,
    y: -8,
    scale: 0.98,
    transition: { duration: 0.18, ease: 'easeIn' as const },
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.98,
    transition: { duration: 0.15, ease: 'easeIn' as const },
  },
};

const megaCardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.04 * i, duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
  }),
};

/* ── Helper: check if a child has rich data ────────────────────────── */

function isServiceChild(item: { label: string; href: string; description?: string; image?: string }): item is ServiceChild {
  return !!(item as ServiceChild).description && !!(item as ServiceChild).image;
}

/* ── Desktop Mega-menu for Services ────────────────────────────────── */

function ServicesMegaMenu({
  label,
  items,
  currentPath,
}: {
  label: string;
  items: readonly (ServiceChild | { label: string; href: string })[];
  currentPath?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isAnyActive = items.some((item) => item.href === currentPath);

  const richItems = items.filter(isServiceChild);
  const hasRichItems = richItems.length > 0;

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen]);

  // If no rich items, fall back to a simple dropdown
  if (!hasRichItems) {
    return (
      <NavDropdownSimple
        label={label}
        items={items}
        currentPath={currentPath}
      />
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        className={`flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition cursor-pointer ${
          isOpen || isAnyActive
            ? 'bg-white text-shehealy-ink shadow-sm'
            : 'text-shehealy-muted hover:bg-white/75 hover:text-shehealy-ink'
        }`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{label}</span>
        <svg
          className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Invisible overlay for click-away */}
            <div
              className="fixed inset-0 z-30"
              onClick={() => setIsOpen(false)}
            />

            {/* Mega-menu panel — static wrapper handles centering, motion handles animation */}
            <div
              className="fixed inset-x-0 top-0 z-40 flex justify-center pointer-events-none"
            >
              <motion.div
                variants={megaMenuVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="pointer-events-auto mt-20 w-[min(96vw,880px)]"
              >
              <div
                className="rounded-3xl border border-white/60 bg-white/[0.97] p-6 shadow-[0_20px_60px_rgba(109,87,146,0.14),0_4px_20px_rgba(109,87,146,0.06)] backdrop-blur-xl"
              >
                {/* Header */}
                <div className="mb-5 flex items-center gap-3 px-1">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-shehealy-lilac-100">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-shehealy-lilac-500">
                      <path d="M12 2L2 7l10 5 10-5-10-5Z" />
                      <path d="M2 17l10 5 10-5" />
                      <path d="M2 12l10 5 10-5" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-shehealy-ink tracking-wide">Our Services</h3>
                    <p className="text-xs text-shehealy-muted mt-0.5">Explore our comprehensive wellness & mental health offerings</p>
                  </div>
                </div>

                {/* Grid of service cards */}
                <div className="grid grid-cols-3 gap-3">
                  {richItems.map((item, i) => {
                    const active = currentPath === item.href;
                    return (
                      <motion.div
                        key={item.label}
                        custom={i}
                        variants={megaCardVariants}
                        initial="hidden"
                        animate="visible"
                      >
                        <Link
                          href={item.href}
                          onClick={() => setIsOpen(false)}
                          className={`group relative flex gap-3.5 rounded-2xl border p-3.5 transition-all duration-200 ${
                            active
                              ? 'border-shehealy-lilac-300 bg-shehealy-lilac-50 shadow-[0_2px_12px_rgba(174,135,239,0.12)]'
                              : 'border-transparent bg-shehealy-lilac-50/40 hover:border-shehealy-lilac-200/60 hover:bg-shehealy-lilac-50 hover:shadow-[0_4px_16px_rgba(109,87,146,0.08)]'
                          }`}
                        >
                          {/* Thumbnail */}
                          <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-shehealy-lilac-100 to-shehealy-rose-100">
                            <Image
                              src={item.image}
                              alt=""
                              fill
                              className="object-cover transition-transform duration-300 group-hover:scale-110"
                              sizes="64px"
                            />
                          </div>

                          {/* Text */}
                          <div className="flex min-w-0 flex-col justify-center">
                            <span className={`text-[13px] font-semibold leading-tight transition-colors ${
                              active ? 'text-shehealy-lilac-500' : 'text-shehealy-ink group-hover:text-shehealy-lilac-500'
                            }`}>
                              {item.label}
                            </span>
                            <span className="mt-1 text-[11px] leading-[1.45] text-shehealy-muted/80 line-clamp-2">
                              {item.description}
                            </span>
                          </div>

                          {/* Hover arrow */}
                          <svg
                            className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-shehealy-lilac-400 opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2.5"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                          </svg>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Bottom accent bar */}
                <div className="mt-5 flex items-center justify-between rounded-xl bg-gradient-to-r from-shehealy-lilac-50 via-shehealy-rose-100/40 to-shehealy-lilac-50 px-4 py-2.5">
                  <span className="text-xs font-medium text-shehealy-muted">
                    Not sure where to start?
                  </span>
                  <Link
                    href="/eiva-session"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-1.5 rounded-full bg-shehealy-lilac-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_2px_8px_rgba(174,135,239,0.3)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_4px_12px_rgba(174,135,239,0.4)]"
                  >
                    <span>Talk to Eiva</span>
                    <svg width="10" height="10" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                </div>
              </div>
            </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Simple dropdown (fallback for non-service nav items with children) ── */

function NavDropdownSimple({
  label,
  items,
  currentPath,
}: {
  label: string;
  items: readonly { label: string; href: string }[];
  currentPath?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isAnyActive = items.some((item) => item.href === currentPath);

  return (
    <div className="relative">
      <button
        type="button"
        className={`flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition cursor-pointer ${
          isOpen || isAnyActive
            ? 'bg-white text-shehealy-ink shadow-sm'
            : 'text-shehealy-muted hover:bg-white/75 hover:text-shehealy-ink'
        }`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <span>{label}</span>
        <svg
          className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute left-0 mt-2 w-56 origin-top-left rounded-2xl border border-white/60 bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(109,87,146,0.12)] backdrop-blur-md z-40 transition-all">
            {items.map((item) => {
              const active = currentPath === item.href;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={`block rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-shehealy-lilac-100 text-shehealy-ink shadow-sm'
                      : 'text-shehealy-muted hover:bg-shehealy-lilac-50 hover:text-shehealy-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ── Mobile Mega-menu Dropdown ──────────────────────────────────────── */

function MobileNavDropdown({
  label,
  items,
  currentPath,
  index,
  mobileMenuOpen,
  onClose,
}: {
  label: string;
  items: readonly (ServiceChild | { label: string; href: string })[];
  currentPath?: string;
  index: number;
  mobileMenuOpen: boolean;
  onClose: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const isAnyActive = items.some((item) => item.href === currentPath);
  const hasRichItems = items.some(isServiceChild);

  return (
    <motion.div
      initial={false}
      animate={
        mobileMenuOpen
          ? { opacity: 1, y: 0, transition: { delay: 0.05 + index * 0.03 } }
          : { opacity: 0, y: -8 }
      }
      className="flex flex-col"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={`flex w-full items-center justify-between rounded-[1rem] px-4 py-3 text-sm font-semibold transition cursor-pointer ${
          isOpen || isAnyActive
            ? 'bg-white/80 text-shehealy-ink shadow-sm'
            : 'text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink'
        }`}
      >
        <span>{label}</span>
        <svg
          className={`h-4 w-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      <motion.div
        initial={false}
        animate={isOpen ? 'open' : 'closed'}
        variants={{
          open: { height: 'auto', opacity: 1, marginTop: 6, marginBottom: 4 },
          closed: { height: 0, opacity: 0, marginTop: 0, marginBottom: 0 },
        }}
        className="overflow-hidden flex flex-col gap-2 pl-2"
      >
        {hasRichItems ? (
          /* Rich card-style items for mobile */
          items.filter(isServiceChild).map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-2xl border p-3 transition-all ${
                  active
                    ? 'border-shehealy-lilac-300 bg-shehealy-lilac-50 shadow-sm'
                    : 'border-transparent bg-white/50 hover:bg-shehealy-lilac-50/60 hover:border-shehealy-lilac-200/40'
                }`}
              >
                {/* Thumbnail */}
                <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-shehealy-lilac-100 to-shehealy-rose-100">
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="48px"
                  />
                </div>
                {/* Text */}
                <div className="flex min-w-0 flex-col">
                  <span className={`text-sm font-semibold leading-tight ${
                    active ? 'text-shehealy-lilac-500' : 'text-shehealy-ink'
                  }`}>
                    {item.label}
                  </span>
                  <span className="mt-0.5 text-[11px] leading-snug text-shehealy-muted/80 line-clamp-2">
                    {item.description}
                  </span>
                </div>
              </Link>
            );
          })
        ) : (
          /* Simple items fallback */
          items.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onClose}
                className={`block rounded-[0.75rem] px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-white text-shehealy-ink shadow-sm'
                    : 'text-shehealy-muted hover:bg-shehealy-lilac-50 hover:text-shehealy-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })
        )}
      </motion.div>
    </motion.div>
  );
}

/* ── Main Header Component ──────────────────────────────────────────── */

export function PublicSiteHeader({
  navLinks = defaultNavLinks,
  currentPath,
  forcePublicNav = false,
}: PublicSiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ status: 'unknown' });

  useEffect(() => {
    if (forcePublicNav) {
      setAuth({ status: 'signed-out' });
      return;
    }

    let active = true;

    async function checkSession() {
      try {
        const session = await getClientSession();

        if (!active) return;

        if (!session?.access_token) {
          setAuth({ status: 'signed-out' });
          return;
        }

        const role = resolveRoleFromSession(session);
        setAuth({
          status: 'signed-in',
          role,
          dashboardHref: role === 'healer' ? '/healer' : '/healie',
        });
      } catch {
        if (active) setAuth({ status: 'signed-out' });
      }
    }

    void checkSession();
    return () => {
      active = false;
    };
  }, [forcePublicNav]);

  const isSignedIn = auth.status === 'signed-in';
  const resolvedNavLinks = isSignedIn ? authenticatedNavLinks : navLinks;

  const filteredNavLinks = resolvedNavLinks.filter(
    (link) => !link.href || (link.href !== '/auth?type=healie' && link.href !== '/healer/auth')
  );

  const showSignInDropdown = !isSignedIn && resolvedNavLinks.some(
    (link) => link.href === '/auth?type=healie' || link.href === '/healer/auth'
  );

  return (
    <header className="relative left-1/2 z-50 mb-10 w-[calc(100vw-5rem)] -translate-x-1/2 rounded-[1.8rem] border border-white/65 bg-white/62 px-5 py-4 shadow-[0_16px_45px_rgba(109,87,146,0.08)] backdrop-blur-xl sm:w-[calc(100vw-12rem)] lg:w-[calc(100vw-18rem)] xl:w-[calc(100vw-24rem)]">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="SheHealy home"
          className="flex items-center"
        >
          <Image
            src="/images/Logo/Shehealy-Logo.png"
            alt="SheHealy"
            width={1000}
            height={300}
            className="block h-auto w-[125px] sm:w-[145px]"
            priority
          />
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
          {filteredNavLinks.map((link) => {
            if (link.children) {
              return (
                <ServicesMegaMenu
                  key={link.label}
                  label={link.label}
                  items={link.children}
                  currentPath={currentPath}
                />
              );
            }

            const isCurrent = currentPath === link.href;

            return (
              <Link
                key={link.label}
                href={link.href || '#'}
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

          {showSignInDropdown && (
            <div className="relative">
              <button
                type="button"
                className={`ml-1 flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold transition cursor-pointer ${
                  dropdownOpen
                    ? 'border border-shehealy-lilac-300 bg-shehealy-lilac-200 text-shehealy-ink shadow-[0_4px_18px_rgba(174,135,239,0.22)]'
                    : 'border border-shehealy-lilac-200 bg-shehealy-lilac-100 text-shehealy-ink shadow-[0_4px_18px_rgba(174,135,239,0.16)] hover:border-shehealy-lilac-300 hover:bg-shehealy-lilac-200 hover:shadow-[0_6px_24px_rgba(174,135,239,0.22)]'
                }`}
                onClick={() => setDropdownOpen((prev) => !prev)}
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
              >
                <span>Sign In</span>
                <svg
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30 cursor-default"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-2xl border border-white/60 bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(109,87,146,0.12)] backdrop-blur-md z-40 transition-all">
                    <Link
                      href="/auth?type=healie"
                      onClick={() => setDropdownOpen(false)}
                      className="block rounded-xl bg-shehealy-lilac-50 px-4 py-2 text-sm font-semibold text-shehealy-ink transition hover:bg-shehealy-lilac-100"
                    >
                      Healie Portal
                    </Link>
                    <Link
                      href="/healer/auth"
                      onClick={() => setDropdownOpen(false)}
                      className="block rounded-xl bg-shehealy-lilac-50 px-4 py-2 text-sm font-semibold text-shehealy-ink transition hover:bg-shehealy-lilac-100"
                    >
                      Healer Portal
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}

          {isSignedIn ? (
            <Link
              href={auth.dashboardHref}
              className="ml-1 inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-500 px-5 py-2 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)]"
            >
              <span>Dashboard</span>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          ) : null}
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
          {filteredNavLinks.map((link, index) => {
            if (link.children) {
              return (
                <MobileNavDropdown
                  key={link.label}
                  label={link.label}
                  items={link.children}
                  currentPath={currentPath}
                  index={index}
                  mobileMenuOpen={mobileMenuOpen}
                  onClose={() => setMobileMenuOpen(false)}
                />
              );
            }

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
                  href={link.href || '#'}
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

          {showSignInDropdown && (
            <motion.div
              initial={false}
              animate={
                mobileMenuOpen
                  ? { opacity: 1, y: 0, transition: { delay: 0.05 + filteredNavLinks.length * 0.03 } }
                  : { opacity: 0, y: -8 }
              }
              className="flex flex-col gap-1 border-t border-white/40 pt-3 mt-1"
            >
              <div className="px-4 pb-1.5 text-xs font-bold uppercase tracking-wider text-shehealy-muted/80">
                Portal Sign In
              </div>
              <Link
                href="/auth?type=healie"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-[1rem] border border-shehealy-lilac-200 bg-shehealy-lilac-50 px-6 py-2.5 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:border-shehealy-lilac-300 hover:bg-shehealy-lilac-100"
              >
                Healie Portal
              </Link>
              <Link
                href="/healer/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-[1rem] border border-shehealy-lilac-200 bg-shehealy-lilac-50 px-6 py-2.5 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:border-shehealy-lilac-300 hover:bg-shehealy-lilac-100"
              >
                Healer Portal
              </Link>
            </motion.div>
          )}

          {isSignedIn ? (
            <motion.div
              initial={false}
              animate={
                mobileMenuOpen
                  ? { opacity: 1, y: 0, transition: { delay: 0.05 + resolvedNavLinks.length * 0.03 } }
                  : { opacity: 0, y: -8 }
              }
            >
              <Link
                href={auth.dashboardHref}
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 flex items-center justify-center gap-2 rounded-[1rem] bg-shehealy-lilac-500 px-4 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600"
              >
                <span>Dashboard</span>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </motion.div>
          ) : null}
        </nav>
      </motion.div>
    </header>
  );
}

/* ── Exported nav link presets ──────────────────────────────────────── */

export const publicHomepageNavLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Eiva', href: '/eiva' },
  {
    label: 'Services',
    children: servicesChildren,
  },
  { label: 'Our Healers', href: '/healers' },
  { label: 'Contact', children: contactChildren },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
] as const;

export const publicMarketingNavLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Eiva', href: '/eiva' },
  {
    label: 'Services',
    children: servicesChildren,
  },
  { label: 'Our Healers', href: '/healers' },
  { label: 'Contact', children: contactChildren },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
] as const;
