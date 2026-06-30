"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  Brain,
  Award,
  Leaf,
  ChevronLeft,
  Calendar,
  MapPin,
  Clock,
  CreditCard,
  GraduationCap,
  Mail,
  Phone,
  Shield,
  Heart,
  Sparkles,
  Quote,
  Lock,
} from "lucide-react";

import { MinimalFooter, PublicSiteHeader, publicMarketingNavLinks } from "@/src/features/public/homepage";
import { homepageEase } from "@/src/features/public/homepage/motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";


type SupportTheme = {
  title: string;
  body: string;
  modalTitle: string;
  modalBody: string;
  modalHighlights: string[];
};

const supportThemes: SupportTheme[] = [
  {
    title: "We start with what you are really carrying",
    body: "If you have been moving through loneliness, emotional pain, stress, anxiety, trauma, or quiet overwhelm, we want you to know this: you do not have to explain it perfectly for it to deserve care.",
    modalTitle: "You do not need perfect words to deserve support",
    modalBody:
      "Many women carry heavy things quietly for far too long. Sometimes it looks like stress. Sometimes it feels like loneliness, anxiety, irritability, trauma, emotional pain, or a kind of exhaustion that is hard to explain. We created SheHealy so you can begin exactly there, without pressure to make your struggle sound neat or easy to understand.",
    modalHighlights: [
      "You do not need a diagnosis before you ask for care.",
      "You do not need to minimize what you are feeling to be taken seriously.",
      "You can start from honesty, even if that honesty sounds like “I do not know how to explain this.”",
    ],
  },
  {
    title: "We connect you with the right kind of support",
    body: "Our care is designed to support real concerns like workload stress, anger, PMS-related emotional strain, panic, depression, and other mental health challenges through qualified psychologists and psychiatrists.",
    modalTitle: "The right support should feel specific, not generic",
    modalBody:
      "Support works better when it actually fits what you are going through. That is why SheHealy is built around real-life concerns women often face, including workload stress, emotional strain, panic, depression, anger, and PMS-related difficulties. Our goal is to connect you with qualified professionals who can meet your situation with empathy and expertise.",
    modalHighlights: [
      "We recognize that emotional distress shows up in many different forms.",
      "We bring qualified psychologists and psychiatrists into the care journey.",
      "We aim to make support feel relevant to your life, not one-size-fits-all.",
    ],
  },
  {
    title: "We make care easier to reach",
    body: "Through online consultations across mental health, physiotherapy, gynecology, and general physician care, we bring expert support closer to your daily life and your schedule.",
    modalTitle: "Good care should be easier to reach",
    modalBody:
      "Getting care should not require extra emotional effort. By offering online consultations across mental health, physiotherapy, gynecology, and general physician care, we make it easier to seek expert help from home and on a schedule that feels manageable. Access matters, especially when asking for care already feels hard.",
    modalHighlights: [
      "Online access helps care fit more naturally into real life.",
      "You can reach support across multiple health needs in one ecosystem.",
      "We remove friction so the next step feels easier to take.",
    ],
  },
];

const founderStories = [
  {
    name: "Dr. Devesh Rawat",
    role: "Co-Founder & CEO",
    qualification: "M.D M.EDITH",
    imageSrc: "/about-founders/Dr-Devesh.png",
    imageAlt: "Portrait of Dr. Devesh Rawat",
    heading: "A vision shaped by medicine, community care, and digital health",
    quote: "We are bridging the gap between clinical excellence and digital access, ensuring that quality healthcare is never out of reach for women.",
    body: "Devesh began his medical journey with an MBBS degree and served as a Junior Resident Healer focusing on community care. Moving to Germany and Austria, he pursued a Master’s in Entrepreneurship in Digital Health, co-founding SheHealy to transform women's digital healthcare in India.",
    highlights: [
      "MBBS & Residency in Community Care",
      "M.Sc. in Digital Health (Austria)",
      "Digital Health Innovator & Tech Lead",
    ],
  },
  {
    name: "Dr. Geetika PT",
    role: "Co-Founder and COO",
    qualification: "BPT (Delhi University), MPT",
    imageSrc: "/about-founders/Dr-Geetika.png",
    imageAlt: "Portrait of Dr. Geetika PT",
    heading: "A care model shaped by listening to women more closely",
    quote: "Healing begins when you feel truly heard. We built SheHealy to be the safe space I wished my patients had.",
    body: "Dr. Geetika is a clinical physiotherapist with extensive experience across premier institutions like Safdarjung Hospital and BL Kapoor. During the pandemic, her virtual consultations with women exposed critical gaps in empathetic care, leading her to co-found SheHealy.",
    highlights: [
      "BPT (Delhi University) & MPT",
      "Clinical experience at Safdarjung & BLK",
      "Virtual Care Pioneer during COVID-19",
    ],
  },
];

const carePrinciples = [
  {
    title: "Safe and private by design",
    body: "We want you to feel safe enough to be honest. Privacy is not an extra here. It is part of how trust begins.",
    icon: "privacy",
    accentClass: "bg-shehealy-lilac-100 text-shehealy-lilac-500",
  },
  {
    title: "Personalized care without hesitation",
    body: "We design every step to reduce hesitation, so asking for help can feel more natural, more human, and less intimidating.",
    icon: "care",
    accentClass: "bg-shehealy-rose-100 text-shehealy-rose-text",
  },
  {
    title: "Access that fits real schedules",
    body: "From online consultations to gentle first steps, we make it easier to seek support from home and on your own time.",
    icon: "time",
    accentClass: "bg-shehealy-surface-tint text-shehealy-ink",
  },
];

const contactPoints = [
  { label: "Founded in 2025", icon: Calendar },
  { label: "Delhi-based team", icon: MapPin },
  { label: "Mon - Sat: 9am - 5pm", icon: Clock },
  { label: "info@shehealy.com", href: "mailto:info@shehealy.com", icon: Mail },
  { label: "+91 96341 79237", href: "tel:+919634179237", icon: Phone },
];

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
      <path
        d="m7 4 6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function CareArcIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
      <path
        d="M12 19.25s-6-3.61-6-8.54a3.6 3.6 0 0 1 6-2.62 3.6 3.6 0 0 1 6 2.62c0 4.93-6 8.54-6 8.54Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function PrivacyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
      <path
        d="M12 3.75 18.25 6v5.63c0 4-2.74 6.57-6.25 8.62-3.51-2.05-6.25-4.62-6.25-8.62V6L12 3.75Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="m9.3 11.8 1.65 1.7 3.75-4.2"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function SoftCareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
      <path
        d="M12 19.25s-5.75-3.46-5.75-8.32a3.3 3.3 0 0 1 5.75-2.12 3.3 3.3 0 0 1 5.75 2.12c0 4.86-5.75 8.32-5.75 8.32Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M9.5 12.2c.6.7 1.35 1.05 2.5 1.05 1.14 0 1.9-.35 2.5-1.05"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function TimeEaseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
      <circle
        cx="12"
        cy="12"
        r="8.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M12 7.75V12l3 1.75"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function AboutPage() {
  const [activeSupportTheme, setActiveSupportTheme] =
    useState<SupportTheme | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const heroHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const { scrollYProgress: heroHeadingScrollProgress } = useScroll({
    target: heroHeadingRef,
    offset: ["start 0.9", "end 0.2"],
  });
  const heroGradientY = useTransform(
    heroHeadingScrollProgress,
    [0, 1],
    ["0%", "100%"],
  );
  const heroGradientPosition = useMotionTemplate`50% ${heroGradientY}`;

  useEffect(() => {
    if (!activeSupportTheme) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveSupportTheme(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeSupportTheme]);

  return (
    <>
      <main className="overflow-x-hidden">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.9),transparent_24%),radial-gradient(circle_at_80%_12%,rgba(223,204,255,0.7),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#faf3fb_52%,#f3e8f7_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.24)_40%,rgba(255,255,255,0)_100%)] opacity-70" />

          <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-16 pt-6 sm:px-8 lg:px-10">
            <PublicSiteHeader
              navLinks={
                publicMarketingNavLinks as unknown as {
                  label: string;
                  href: string;
                }[]
              }
              currentPath="/about"
            />

            <div className="grid flex-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
              <SectionReveal className="relative z-10">
                <div className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/72 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500 shadow-sm backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-shehealy-lilac-400" />
                  About SheHealy
                </div>
                <p className="mb-5 mt-6 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                  Women-first digital healthcare
                </p>
                <motion.h1
                  ref={heroHeadingRef}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 22, filter: "blur(10px)" }
                  }
                  whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.75,
                    ease: homepageEase,
                  }}
                  style={
                    prefersReducedMotion
                      ? undefined
                      : {
                          backgroundImage:
                            "linear-gradient(180deg, #241f30 0%, #31293f 32%, #4a4358 44%, #7a7388 50%, #4a4358 56%, #31293f 72%, #241f30 100%)",
                          backgroundSize: "100% 220%",
                          backgroundPosition: heroGradientPosition,
                          WebkitBackgroundClip: "text",
                          backgroundClip: "text",
                          color: "transparent",
                        }
                  }
                  className="max-w-4xl font-display text-5xl font-semibold leading-[0.92] tracking-[-0.07em] text-shehealy-ink sm:text-6xl lg:text-[5.15rem]"
                >
                  We built SheHealy so asking for care can feel safe, private,
                  and deeply human.
                </motion.h1>
                <p className="mt-8 max-w-2xl text-base leading-8 text-shehealy-muted sm:text-lg">
                  SheHealy is a women-focused healthcare platform created for
                  moments when you know you need support, but do not want to
                  feel judged, rushed, or dismissed. We bring together expert
                  care, emotional sensitivity, and privacy so your first step
                  can feel lighter.
                </p>

                <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                  <Link
                    href="/auth?next=/healie/healers&type=healie"
                    className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_22px_40px_rgba(49,41,63,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32]"
                  >
                    Book a Consultation
                  </Link>
                  <Link
                    href="/eiva-session"
                    className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/70 bg-white/82 px-7 text-base font-semibold text-shehealy-ink shadow-[0_10px_28px_rgba(114,92,149,0.08)] transition duration-300 hover:-translate-y-0.5 hover:bg-white"
                  >
                    Start with Eiva
                  </Link>
                </div>

                <div className="mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
                  {[
                    [
                      "2025",
                      "We started with one clear belief: women deserve a better care experience.",
                    ],
                    [
                      "Online-first",
                      "We make expert consultations easier to access from home.",
                    ],
                    [
                      "Women-centered",
                      "We build every touchpoint around trust, comfort, and emotional safety.",
                    ],
                  ].map(([label, detail]) => (
                    <div
                      key={label}
                      className="rounded-[1.4rem] border border-white/70 bg-white/62 px-4 py-4 shadow-[0_14px_36px_rgba(114,92,149,0.08)] backdrop-blur-lg"
                    >
                      <p className="text-sm font-semibold text-shehealy-ink">
                        {label}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-shehealy-muted">
                        {detail}
                      </p>
                    </div>
                  ))}
                </div>
              </SectionReveal>

              <SectionReveal className="relative" delay={0.08}>
                <div className="relative overflow-hidden rounded-[2.3rem] border border-white/55 bg-white/60 p-5 shadow-[0_34px_95px_rgba(109,87,146,0.14)] backdrop-blur-xl">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,232,241,0.54),transparent_22%),radial-gradient(circle_at_bottom_left,rgba(221,205,255,0.52),transparent_30%)]" />
                  
                  <div className="relative grid gap-5">
                    {/* Feature Highlight Widget */}
                    <div className="rounded-[1.8rem] border border-white/80 bg-white/85 p-6 shadow-[0_12px_36px_rgba(109,87,146,0.06)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-shehealy-lilac-500">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-shehealy-lilac-100">
                            <Lock className="h-4 w-4" />
                          </div>
                          <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Privacy Shield</span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Active
                        </span>
                      </div>
                      <h3 className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight text-shehealy-ink">
                        100% Secure & Confidential consultations
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-shehealy-muted">
                        Every message, medical history, and video call is end-to-end encrypted. We prioritize emotional safety so you can share without boundaries.
                      </p>
                    </div>

                    {/* Features Quick Grid */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-[1.6rem] border border-white/85 bg-white/85 p-5 shadow-[0_8px_24px_rgba(109,87,146,0.04)]">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                          <Brain className="h-5 w-5" />
                        </div>
                        <h4 className="mt-3.5 text-[14px] font-bold text-shehealy-ink">Expert Team</h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-shehealy-muted">
                          Qualified clinical psychologists, psychiatrists, and specialized therapists.
                        </p>
                      </div>

                      <div className="rounded-[1.6rem] border border-white/85 bg-white/85 p-5 shadow-[0_8px_24px_rgba(109,87,146,0.04)]">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-shehealy-rose-100 text-shehealy-rose-text">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <h4 className="mt-3.5 text-[14px] font-bold text-shehealy-ink">Eiva AI Assistant</h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-shehealy-muted">
                          AI guided assessments and check-ins available 24/7.
                        </p>
                      </div>
                    </div>

                    {/* Quick Access Card */}
                    <div className="rounded-[1.6rem] border border-shehealy-accent-border bg-shehealy-accent-soft p-5">
                      <div className="flex items-center gap-2 text-shehealy-rose-text">
                        <Heart className="h-4.5 w-4.5" />
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Our Care Scope</span>
                      </div>
                      <p className="mt-3 text-sm font-medium leading-relaxed text-shehealy-ink">
                        Physiotherapy, Gynecology, Mental Health, and Physician Consults all integrated into a unified supportive care ecosystem.
                      </p>
                    </div>
                  </div>
                </div>
              </SectionReveal>
            </div>
          </div>
        </section>

        <SectionReveal
          as="section"
          className="px-6 py-20 sm:px-8 lg:px-10"
          id="why-shehealy"
        >
          <div className="mx-auto max-w-7xl">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                Why We Exist
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                We are building care around the things women carry quietly.
              </h2>
              <p className="mt-5 text-base leading-8 text-shehealy-muted">
                Sometimes what you are carrying does not fit neatly into a label. We created SheHealy to make seeking care feel respectful, light, and completely free of judgment.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {supportThemes.map((theme, index) => {
                const Icon = index === 0 ? Heart : index === 1 ? Shield : Sparkles;
                return (
                  <motion.div
                    key={theme.title}
                    whileHover={{ y: -6 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-[2.2rem] border border-shehealy-line bg-white/72 p-7 shadow-[0_16px_40px_rgba(109,87,146,0.06)] backdrop-blur-lg flex flex-col justify-between"
                  >
                    <div>
                      <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${
                        index === 0 ? "bg-shehealy-lilac-100 text-shehealy-lilac-500" : index === 1 ? "bg-shehealy-rose-100 text-shehealy-rose-text" : "bg-shehealy-surface-tint text-shehealy-ink"
                      }`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-6 text-xl font-bold text-shehealy-ink leading-snug">
                        {theme.title}
                      </h3>
                      <p className="mt-4 text-sm leading-relaxed text-shehealy-muted">
                        {theme.body}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSupportTheme(theme)}
                      className="mt-8 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-shehealy-lilac-500 hover:text-shehealy-lilac-600 transition cursor-pointer"
                    >
                      <span>Explore details</span>
                      <ChevronRightIcon />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </SectionReveal>

        <SectionReveal
          as="section"
          className="relative overflow-hidden px-6 py-20 sm:px-8 lg:px-10"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(247,216,234,0.36),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.3),rgba(247,242,255,0.54))]" />
          <div className="relative mx-auto max-w-7xl">
            <div className="max-w-3xl mb-14">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                The Founders
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                Clinical insight meeting digital innovation.
              </h2>
              <p className="mt-5 text-base leading-8 text-shehealy-muted">
                SheHealy was co-founded by medical and clinical professionals who saw the gaps in access and empathy in traditional healthcare systems.
              </p>
            </div>

            <div className="grid gap-8 lg:grid-cols-2">
              {founderStories.map((founder) => (
                <article
                  key={founder.name}
                  className="rounded-[2.4rem] border border-white/80 bg-white/85 p-8 shadow-[0_24px_55px_rgba(109,87,146,0.08)] backdrop-blur-xl flex flex-col justify-between"
                >
                  <div>
                    {/* Header: Name and Photo */}
                    <div className="flex items-center justify-between gap-6 pb-6 border-b border-shehealy-line">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-shehealy-rose-text">
                          {founder.role}
                        </span>
                        <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-shehealy-ink">
                          {founder.name}
                        </h3>
                        <p className="text-xs font-medium text-shehealy-muted mt-1">
                          {founder.qualification}
                        </p>
                      </div>

                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-gradient-to-br from-shehealy-lilac-100 to-shehealy-rose-100 shadow-md">
                        <Image
                          src={founder.imageSrc}
                          alt={founder.imageAlt}
                          fill
                          sizes="80px"
                          className="object-cover object-top"
                        />
                      </div>
                    </div>

                    {/* Quote block */}
                    <div className="relative my-6 pl-6 border-l-2 border-shehealy-lilac-200">
                      <Quote className="absolute left-[-2px] top-[-8px] h-4 w-4 text-shehealy-lilac-300 opacity-30 transform -scale-x-100" />
                      <p className="text-sm font-medium italic leading-relaxed text-shehealy-ink/90">
                        "{founder.quote}"
                      </p>
                    </div>

                    {/* Body text */}
                    <p className="text-sm leading-relaxed text-shehealy-muted">
                      {founder.body}
                    </p>
                  </div>

                  {/* Highlights section */}
                  <div className="mt-8 grid gap-2.5">
                    {founder.highlights.map((highlight) => (
                      <div
                        key={highlight}
                        className="flex items-center gap-3 rounded-xl border border-shehealy-line bg-shehealy-surface-tint/60 px-4 py-3 text-xs font-semibold text-shehealy-ink"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-shehealy-lilac-500" />
                        <span>{highlight}</span>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </SectionReveal>

        <SectionReveal as="section" className="px-6 py-20 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                How Care Should Feel
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                What we offer is a different feeling around care.
              </h2>
              <p className="mt-5 text-base leading-8 text-shehealy-muted">
                We believe that the way a health platform speaks to you is as important as the service itself. Every interaction is designed to feel warm, clear, and reassuring.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {carePrinciples.map((principle, index) => {
                const Icon =
                  principle.icon === "privacy"
                    ? PrivacyIcon
                    : principle.icon === "care"
                      ? SoftCareIcon
                      : TimeEaseIcon;

                return (
                  <motion.article
                    key={principle.title}
                    whileHover={{
                      y: -6,
                      boxShadow: "0 24px 54px rgba(109,87,146,0.12)",
                      borderColor: "rgba(174,135,239,0.22)",
                    }}
                    className="rounded-[1.8rem] border border-shehealy-line bg-white/74 p-6 shadow-[0_12px_36px_rgba(109,87,146,0.05)] transition-all duration-300 flex flex-col justify-between"
                  >
                    <div>
                      <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${principle.accentClass}`}>
                        <Icon />
                      </div>
                      <h4 className="mt-5 text-base font-bold leading-snug text-shehealy-ink">
                        {principle.title}
                      </h4>
                      <p className="mt-2.5 text-xs leading-relaxed text-shehealy-muted">
                        {principle.body}
                      </p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </SectionReveal>

        <SectionReveal
          as="section"
          className="px-6 pb-10 pt-4 sm:px-8 lg:px-10"
        >
          <div className="mx-auto max-w-7xl rounded-[2.4rem] border border-white/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(247,242,255,0.84))] p-8 shadow-[0_28px_64px_rgba(109,87,146,0.12)] sm:p-10">
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                  Reach out
                </p>
                <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                  Your health. Your pace. Your next step.
                </h2>
                <p className="mt-5 max-w-3xl text-base leading-8 text-shehealy-muted">
                  If you are ready, we are here to help you take the next step
                  toward support. You can explore healers, begin with Eiva, and
                  choose the kind of care that feels right for you today.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_18px_38px_rgba(49,41,63,0.2)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32]"
                >
                  Find a Healer
                </Link>
                <Link
                  href="/auth?type=healie"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border border-shehealy-line bg-white/82 px-7 text-base font-semibold text-shehealy-ink transition duration-300 hover:-translate-y-0.5 hover:bg-white"
                >
                  Healie Access
                </Link>
              </div>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-5">
              {contactPoints.map((item) => {
                const IconComponent = item.icon;
                const innerContent = (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                      <IconComponent className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-semibold text-shehealy-ink">{item.label}</span>
                  </div>
                );

                if (item.href) {
                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      className="rounded-[1.25rem] border border-shehealy-line bg-white/72 p-3 shadow-sm hover:border-shehealy-lilac-300 hover:bg-white transition duration-200"
                    >
                      {innerContent}
                    </a>
                  );
                }

                return (
                  <div
                    key={item.label}
                    className="rounded-[1.25rem] border border-shehealy-line bg-white/72 p-3 shadow-sm"
                  >
                    {innerContent}
                  </div>
                );
              })}
            </div>
          </div>
        </SectionReveal>
        <MinimalFooter />
      </main>

      <AnimatePresence>
        {activeSupportTheme ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(32,24,44,0.46)] px-4 py-8 backdrop-blur-md"
            onClick={() => setActiveSupportTheme(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.28, ease: homepageEase }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="about-theme-modal-title"
              className="relative w-full max-w-2xl overflow-hidden rounded-[2.3rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(248,240,252,0.94))] shadow-[0_28px_90px_rgba(49,41,63,0.24)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,232,241,0.8),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(221,205,255,0.72),transparent_30%)]" />
              <div className="relative px-6 py-6 sm:px-8 sm:py-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                      Why we exist
                    </p>
                    <h3
                      id="about-theme-modal-title"
                      className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-4xl"
                    >
                      {activeSupportTheme.modalTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSupportTheme(null)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/75 text-shehealy-ink shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                    aria-label="Close why we exist detail"
                  >
                    <span className="text-xl leading-none">×</span>
                  </button>
                </div>

                <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
                  {activeSupportTheme.modalBody}
                </p>

                <div className="mt-8 space-y-3">
                  {activeSupportTheme.modalHighlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="rounded-[1.4rem] border border-white/65 bg-white/62 px-4 py-4 shadow-sm backdrop-blur-md"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-shehealy-lilac-400" />
                        <p className="text-sm leading-7 text-shehealy-muted sm:text-base">
                          {highlight}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-6 text-shehealy-muted">
                    This is the heart of what SheHealy is trying to make feel
                    easier.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSupportTheme(null)}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-shehealy-ink px-5 text-sm font-semibold text-white transition duration-300 hover:bg-[#241b32]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
