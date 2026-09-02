"use client";

import Image from "next/image";
import Link from "next/link";
import { isLegalContentApproved } from "@/src/shared/lib/legalContent";
import { CookieSettingsButton } from "@/src/shared/components/CookieSettingsButton";

const socialLinks = [
  { label: "Instagram", href: "https://www.instagram.com/shehealyofficial" },
  { label: "Facebook", href: "https://www.facebook.com/shehealyofficial" },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/shehealyofficial",
  },
] as const;

const quickLinks = [
  { label: "Cookie Policy", href: "/cookies" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms of Use", href: "/term-of-use" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Support Our Cause", href: "/donate" },
  { label: "Contact", href: "/contact" },
] as const;

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M13.5 21v-7h2.5l.4-3h-2.9V9.1c0-.87.24-1.46 1.49-1.46H16V5.02c-.18-.02-.82-.07-1.56-.07-2.64 0-4.44 1.61-4.44 4.58V11H7.5v3H10v7h3.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M7.75 3h8.5A4.75 4.75 0 0 1 21 7.75v8.5A4.75 4.75 0 0 1 16.25 21h-8.5A4.75 4.75 0 0 1 3 16.25v-8.5A4.75 4.75 0 0 1 7.75 3Zm0 1.75A3 3 0 0 0 4.75 7.75v8.5a3 3 0 0 0 3 3h8.5a3 3 0 0 0 3-3v-8.5a3 3 0 0 0-3-3h-8.5Zm8.88 1.31a1.06 1.06 0 1 1 0 2.12 1.06 1.06 0 0 1 0-2.12ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.75A3.25 3.25 0 1 0 12 15.25 3.25 3.25 0 0 0 12 8.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M6.94 8.9H3.75V20h3.19V8.9ZM5.34 4a1.85 1.85 0 1 0 0 3.7 1.85 1.85 0 0 0 0-3.7Zm8.05 4.9h-3.05V20h3.18v-5.48c0-1.45.27-2.86 2.07-2.86 1.77 0 1.79 1.66 1.79 2.95V20h3.18v-6.08c0-2.99-.64-5.29-4.13-5.29-1.68 0-2.8.92-3.26 1.79h-.04V8.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5">
      <path
        d="M12 20.25s6-5.08 6-10.13A6 6 0 1 0 6 10.12c0 5.05 6 10.13 6 10.13Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle
        cx="12"
        cy="10"
        r="2.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5">
      <rect
        x="4"
        y="6"
        width="16"
        height="12"
        rx="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="m5 8 6.2 4.65a1.35 1.35 0 0 0 1.6 0L19 8"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5">
      <circle
        cx="12"
        cy="12"
        r="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M12 8.2v4.15l2.8 1.75"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5">
      <path
        d="M7.6 4.75h2.14c.38 0 .72.25.83.61l.82 2.7a.9.9 0 0 1-.23.91l-1.32 1.32a13.84 13.84 0 0 0 4.07 4.07l1.32-1.32a.9.9 0 0 1 .91-.23l2.7.82c.36.11.61.45.61.83v2.14a1.4 1.4 0 0 1-1.4 1.4h-.95C10.62 19 5 13.38 5 6.15v-.95a1.4 1.4 0 0 1 1.4-1.4Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

const socialIcons = {
  Facebook: FacebookIcon,
  Instagram: InstagramIcon,
  LinkedIn: LinkedInIcon,
} as const;

export function MinimalFooter() {
  const legalLinks = isLegalContentApproved(process.env)
    ? [
        { label: "AI Consent", href: "/ai-consent" },
        { label: "Donation Policy", href: "/donation-policy" },
      ]
    : [];

  return (
    <footer className="border-t border-[#eadfeb] bg-[linear-gradient(180deg,#fff8fb_0%,#fffdfd_42%,#f9f3ff_100%)] px-6 py-14 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        {/* Existing Contact & Links Layout */}
        <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-4 xl:gap-8 border-b border-shehealy-line-soft pb-12">
          <div className="space-y-5">
            <Link
              href="/"
              aria-label="SheHealy home"
              className="inline-flex items-center transition hover:opacity-90"
            >
              <Image
                src="/images/Logo/Shehealy-Logo.png"
                alt="SheHealy"
                width={1000}
                height={300}
                className="block h-auto w-[132px] sm:w-[156px]"
              />
            </Link>
            <p className="max-w-sm text-sm leading-7 text-shehealy-muted">
              Founded in 2025 by Dr. Geetika and Dr. Devesh Rawat, SheHealy is
              committed to empowering women by offering compassionate and
              empathetic mental health and emotional care in a safe, private, and
              compassionate environment, ensuring personalised care without
              hesitation.
            </p>
            <div className="flex flex-wrap gap-3">
              {socialLinks.map((link) => {
                const Icon = socialIcons[link.label];

                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    aria-label={link.label}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/80 bg-white/82 text-shehealy-ink shadow-[0_12px_30px_rgba(86,67,109,0.08)] transition hover:-translate-y-0.5 hover:bg-white"
                  >
                    <Icon />
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="space-y-5">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
              Contact Details
            </h2>
            <div className="space-y-3 text-sm leading-7 text-shehealy-muted">
              <p className="flex items-start gap-3">
                <span className="mt-1 inline-flex shrink-0 text-shehealy-ink/70">
                  <LocationIcon />
                </span>
                <span>Delhi, India</span>
              </p>
              <a
                href="mailto:info@shehealy.com"
                className="flex items-start gap-3 transition hover:text-shehealy-ink"
              >
                <span className="mt-1 inline-flex shrink-0 text-shehealy-ink/70">
                  <MailIcon />
                </span>
                <span>info@shehealy.com</span>
              </a>
              <p className="flex items-start gap-3">
                <span className="mt-1 inline-flex shrink-0 text-shehealy-ink/70">
                  <ClockIcon />
                </span>
                <span>Mon - Sat : 9.00 AM - 5.00 PM</span>
              </p>
              <a
                href="tel:+919634179237"
                className="flex items-start gap-3 transition hover:text-shehealy-ink"
              >
                <span className="mt-1 inline-flex shrink-0 text-shehealy-ink/70">
                  <PhoneIcon />
                </span>
                <span>+91 96341 79237</span>
              </a>
            </div>
          </div>

          <div className="space-y-5">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
              Quick Links
            </h2>
            <nav className="flex flex-col items-start gap-3 text-sm font-medium text-shehealy-muted">
              {quickLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="transition hover:text-shehealy-ink"
                >
                  {link.label}
                </Link>
              ))}
              {legalLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="transition hover:text-shehealy-ink"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-5">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-shehealy-ink">
              Book an Appointment
            </h2>
            <p className="max-w-sm text-sm leading-7 text-shehealy-muted">
              Easily Schedule an online appointment for any time Mental Health
              Support and Emotional care by Experts. Get expert medical advice
              from the comfort of your home.
            </p>
            <Link
              href="/healers"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-shehealy-ink px-6 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#241b32]"
            >
              Browse Healers
            </Link>
          </div>
        </div>

        {/* Minimal Copyright Footer */}
        <div className="mt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-semibold text-shehealy-muted">
          <p>SheHealy © 2026. All rights reserved.</p>
          <p className="text-shehealy-lilac-500">
            You are joined. You are heard. You matter.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <CookieSettingsButton />
            <span>Private & Confidential</span>
            <span>Women First</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
