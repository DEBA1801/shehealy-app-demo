'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

import { getClientSession } from '@/src/shared/lib/clientSession';

type AuthState =
  | { status: 'unknown' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; role: 'healie' | 'healer'; dashboardHref: string };

type PublicSiteHeaderProps = {
  navLinks?: { label: string; href: string }[];
  currentPath?: string;
};

const defaultNavLinks = [
  { label: 'About', href: '/about' },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Talk to a Healer', href: '/auth?next=/healie/healers&type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
];

const authenticatedNavLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Eiva', href: '/eiva' },
];

function resolveRoleFromSession(session: {
  user: { user_metadata?: Record<string, unknown> | null };
}): 'healie' | 'healer' {
  const role = session.user.user_metadata?.role;
  return role === 'healer' ? 'healer' : 'healie';
}

export function PublicSiteHeader({
  navLinks = defaultNavLinks,
  currentPath,
}: PublicSiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ status: 'unknown' });

  useEffect(() => {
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
    return () => { active = false; };
  }, []);

  const isSignedIn = auth.status === 'signed-in';
  const resolvedNavLinks = isSignedIn ? authenticatedNavLinks : navLinks;

  const filteredNavLinks = resolvedNavLinks.filter(
    (link) => link.href !== '/auth?type=healie' && link.href !== '/healer/auth'
  );

  const showSignInDropdown = !isSignedIn && resolvedNavLinks.some(
    (link) => link.href === '/auth?type=healie' || link.href === '/healer/auth'
  );

  return (
    <header className="relative z-50 mb-10 rounded-[1.8rem] border border-white/65 bg-white/62 px-5 py-4 shadow-[0_16px_45px_rgba(109,87,146,0.08)] backdrop-blur-xl">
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
          {filteredNavLinks.map((link) => {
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

          {showSignInDropdown && (
            <div className="relative">
              <button
                type="button"
                className={`flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium transition cursor-pointer ${
                  dropdownOpen
                    ? 'bg-white text-shehealy-ink shadow-sm'
                    : 'text-shehealy-muted hover:bg-white/75 hover:text-shehealy-ink'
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
                      className="block rounded-xl px-4 py-2 text-sm font-semibold text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink transition"
                    >
                      Healie Portal
                    </Link>
                    <Link
                      href="/healer/auth"
                      onClick={() => setDropdownOpen(false)}
                      className="block rounded-xl px-4 py-2 text-sm font-semibold text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink transition"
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
              <span>Go to Dashboard</span>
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
                className="block rounded-[1rem] px-6 py-2.5 text-sm font-semibold text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink transition"
              >
                Healie Portal
              </Link>
              <Link
                href="/healer/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-[1rem] px-6 py-2.5 text-sm font-semibold text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink transition"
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
                <span>Go to Dashboard</span>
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

export const publicHomepageNavLinks = [
  { label: 'About', href: '/about' },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Talk to a Healer', href: '/auth?next=/healie/healers&type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
] as const;

export const publicMarketingNavLinks = [
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Eiva', href: '/eiva' },
  { label: 'About', href: '/about' },
  { label: 'Healie Access', href: '/auth?type=healie' },
  { label: 'Talk to a Healer', href: '/auth?next=/healie/healers&type=healie' },
  { label: 'Healer Sign In', href: '/healer/auth' },
] as const;
