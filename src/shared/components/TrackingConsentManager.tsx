'use client';

import Link from 'next/link';
import Script from 'next/script';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

import { OPEN_COOKIE_SETTINGS_EVENT } from '@/src/shared/components/CookieSettingsButton';
import { MetaPixel } from '@/src/shared/components/MetaPixel';
import {
  clearOptionalTrackingCookies,
  createTrackingConsentPreferences,
  readBrowserTrackingConsent,
  writeBrowserTrackingConsent,
  type TrackingConsentPreferences,
} from '@/src/shared/lib/trackingConsent';

const GOOGLE_ANALYTICS_ID = 'G-L8ESEHHJ67';

function GoogleAnalytics() {
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GOOGLE_ANALYTICS_ID}');
        `}
      </Script>
    </>
  );
}

function PreferenceToggle({
  checked,
  description,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  disabled?: boolean;
  label: string;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start justify-between gap-5 rounded-2xl border p-4 sm:p-5 ${
        disabled
          ? 'border-shehealy-line-soft bg-shehealy-lilac-50/55'
          : 'cursor-pointer border-shehealy-line bg-white transition-colors duration-200 hover:border-shehealy-lilac-300'
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-shehealy-ink">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-shehealy-muted sm:text-sm">
          {description}
        </span>
      </span>
      <span className="relative mt-0.5 shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
        />
        <span className="block h-7 w-12 rounded-full border border-shehealy-line-strong bg-shehealy-lilac-100 transition-colors duration-200 peer-checked:border-shehealy-lilac-500 peer-checked:bg-shehealy-lilac-500 peer-focus-visible:ring-2 peer-focus-visible:ring-shehealy-lilac-400 peer-focus-visible:ring-offset-2 peer-disabled:opacity-70" />
        <span className="pointer-events-none absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function TrackingConsentManager() {
  const [preferences, setPreferences] = useState<TrackingConsentPreferences | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(false);
  const [draftMarketing, setDraftMarketing] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const storedPreferences = readBrowserTrackingConsent();
    const globalPrivacyControlEnabled = Boolean(
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl,
    );

    if (storedPreferences?.marketing && globalPrivacyControlEnabled) {
      const privacyAdjustedPreferences = createTrackingConsentPreferences({
        analytics: storedPreferences.analytics,
        marketing: false,
      });
      writeBrowserTrackingConsent(privacyAdjustedPreferences);
      clearOptionalTrackingCookies();
      setPreferences(privacyAdjustedPreferences);
    } else {
      setPreferences(storedPreferences);
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    const openSettings = () => {
      const current = readBrowserTrackingConsent();
      setDraftAnalytics(current?.analytics ?? false);
      setDraftMarketing(current?.marketing ?? false);
      setIsPreferencesOpen(true);
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, openSettings);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, openSettings);
  }, []);

  useEffect(() => {
    if (!isPreferencesOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && preferences) {
        setIsPreferencesOpen(false);
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (!first || !last) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.body.style.overflow = 'hidden';
    (closeButtonRef.current ?? dialogRef.current)?.focus();
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPreferencesOpen, preferences]);

  const savePreferences = (analytics: boolean, marketing: boolean) => {
    const next = createTrackingConsentPreferences({ analytics, marketing });
    const revokedExistingConsent = Boolean(
      (preferences?.analytics && !analytics) ||
        (preferences?.marketing && !marketing),
    );

    writeBrowserTrackingConsent(next);
    setPreferences(next);
    setIsPreferencesOpen(false);

    if (!analytics || !marketing) {
      clearOptionalTrackingCookies();
    }

    if (revokedExistingConsent) {
      window.gtag?.('consent', 'update', {
        analytics_storage: analytics ? 'granted' : 'denied',
        ad_storage: marketing ? 'granted' : 'denied',
        ad_user_data: marketing ? 'granted' : 'denied',
        ad_personalization: marketing ? 'granted' : 'denied',
      });
      if (!marketing) window.fbq?.('consent', 'revoke');
      window.location.reload();
    }
  };

  if (!isHydrated) {
    return null;
  }

  const showInitialBanner = !preferences && !isPreferencesOpen;

  return (
    <>
      {preferences?.analytics ? <GoogleAnalytics /> : null}
      {preferences?.marketing ? (
        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>
      ) : null}

      {showInitialBanner ? (
        <section
          aria-label="Cookie consent"
          className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-5xl rounded-[1.4rem] border border-shehealy-line-strong bg-white/95 p-5 shadow-[0_24px_70px_rgba(49,41,63,0.22)] backdrop-blur-xl sm:inset-x-5 sm:bottom-5 sm:p-6"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 gap-4">
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-shehealy-lilac-100 text-shehealy-lilac-600 sm:inline-flex">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold text-shehealy-ink">
                  Your privacy, your choice
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-shehealy-muted">
                  We use optional analytics to understand site performance and optional marketing
                  tools to measure campaigns. They stay off unless you choose to enable them.
                  Essential cookies keep the platform secure and working.
                </p>
                <Link
                  href="/cookies"
                  className="mt-2 inline-flex text-sm font-semibold text-shehealy-lilac-600 underline decoration-shehealy-lilac-300 underline-offset-4 transition-colors hover:text-shehealy-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                >
                  Read our Cookie Policy
                </Link>
              </div>
            </div>
            <div className="grid shrink-0 gap-2 sm:grid-cols-3 lg:w-[28rem]">
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-full border border-shehealy-ink bg-shehealy-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#241b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2"
                onClick={() => savePreferences(true, true)}
              >
                Accept all
              </button>
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-full border border-shehealy-ink bg-white px-5 text-sm font-semibold text-shehealy-ink transition-colors duration-200 hover:bg-shehealy-lilac-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2"
                onClick={() => savePreferences(false, false)}
              >
                Reject all
              </button>
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-full border border-shehealy-line-strong bg-white px-5 text-sm font-semibold text-shehealy-ink transition-colors duration-200 hover:border-shehealy-lilac-400 hover:bg-shehealy-lilac-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2"
                onClick={() => {
                  setDraftAnalytics(false);
                  setDraftMarketing(false);
                  setIsPreferencesOpen(true);
                }}
              >
                Customize
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {isPreferencesOpen ? (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-shehealy-ink/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && preferences) {
              setIsPreferencesOpen(false);
            }
          }}
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-preferences-title"
            tabIndex={-1}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[1.5rem] border border-white/80 bg-[#fffdfd] p-5 shadow-[0_28px_90px_rgba(49,41,63,0.3)] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-600">
                  Privacy controls
                </p>
                <h2
                  id="cookie-preferences-title"
                  className="mt-2 font-display text-2xl font-semibold text-shehealy-ink"
                >
                  Choose your cookie preferences
                </h2>
              </div>
              {preferences ? (
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close cookie preferences"
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-shehealy-line bg-white text-shehealy-ink transition-colors duration-200 hover:bg-shehealy-lilac-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                  onClick={() => setIsPreferencesOpen(false)}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <p className="mt-4 text-sm leading-6 text-shehealy-muted">
              Optional technologies are disabled unless you enable them. Your choice lasts 180
              days and can be changed later from “Cookie settings” in the footer.
            </p>

            <div className="mt-6 space-y-3">
              <PreferenceToggle
                checked
                disabled
                label="Essential"
                description="Required for security, authentication, payments, and remembering your privacy choice."
              />
              <PreferenceToggle
                checked={draftAnalytics}
                label="Analytics"
                description="Allows Google Analytics to help us understand aggregate website performance and usage."
                onChange={setDraftAnalytics}
              />
              <PreferenceToggle
                checked={draftMarketing}
                label="Marketing"
                description="Allows Meta Pixel and Conversions API to measure campaign results. We do not send intake answers, messages, or health details."
                onChange={setDraftMarketing}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href="/cookies"
                className="text-center text-sm font-semibold text-shehealy-lilac-600 underline decoration-shehealy-lilac-300 underline-offset-4 transition-colors hover:text-shehealy-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
              >
                Cookie Policy
              </Link>
              <button
                type="button"
                className="min-h-11 cursor-pointer rounded-full bg-shehealy-ink px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#241b32] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2"
                onClick={() => savePreferences(draftAnalytics, draftMarketing)}
              >
                Save preferences
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
