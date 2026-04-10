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

import { MinimalFooter } from "@/src/features/public/homepage";
import { homepageEase } from "@/src/features/public/homepage/motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Patient Access", href: "/auth?type=patient" },
  {
    label: "Talk to a Doctor",
    href: "/auth?next=/patient/doctors&type=patient",
  },
  { label: "Doctor Sign In", href: "/doctor/auth" },
];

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
    body: "Devesh Rawat, began his medical journey in 2014 with an MBBS degree in the Philippines. After graduating in 2020, he returned to India, serving as a Junior Resident Doctor at Nayati Hospital during the COVID-19 pandemic and later at a trust hospital, focusing on community care. In 2023, he moved to Germany for further training and discovered a passion for digital healthcare innovation. In 2024, he pursued a Master’s in Entrepreneurship in Digital Health at the Medical University of Graz, Austria, and launched a women-centric healthcare venture in India to improve access and outcomes for women’s health.",
    highlights: [
      "Understood how often quality care feels hard to access in real life.",
      "Brought a digital-health perspective to women-centered care in India.",
      "Helped build SheHealy as a more thoughtful and reachable healthcare experience.",
    ],
  },
  {
    name: "Dr. Geetika PT",
    role: "Co-Founder and COO",
    qualification: "BPT(Delhi University), MPT",
    imageSrc: "/about-founders/Dr-Geetika-20260406.png",
    imageAlt: "Portrait of Dr. Geetika PT",
    heading: "A care model shaped by listening to women more closely",
    body: "Dr. Geetika is the co-founder and COO of SheHealy, a women-focused healthcare platform committed to delivering compassionate, accessible, and personalized care. A graduate of Delhi University, she has worked across some of India’s most respected medical institutions, including Safdarjung Hospital, BL Kapoor, and SVNIRTAR.During the pandemic, she began offering virtual consultations and connected deeply with women who felt overlooked in traditional healthcare. Their stories revealed a clear need for a more understanding, empathetic, and inclusive approach to care. Motivated by these experiences, Dr. Geetika co-founded SheHealy to create a safe space where women feel heard, supported, and empowered to take charge of their health. For her, this is not just a professional pursuit—it’s a mission to transform how women experience healthcare in India",
    highlights: [
      "Grounded SheHealy in compassion, access, and practical support.",
      "Focused on building a space where women feel heard and respected.",
      "Turned clinical insight into a more inclusive journey into care.",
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
  "Founded in 2025",
  "Delhi-based team",
  "Mon - Sat : 9.00 AM - 5.00 PM",
  "info.shehealy@gmail.com",
  "+91 96341 79237",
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
            <header className="mb-10 rounded-[1.8rem] border border-white/65 bg-white/62 px-5 py-4 shadow-[0_16px_45px_rgba(109,87,146,0.08)] backdrop-blur-xl">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <Link
                  href="/"
                  className="font-display text-sm font-bold uppercase tracking-[0.32em] text-shehealy-ink"
                >
                  SheHealy
                </Link>

                <nav
                  aria-label="Public"
                  className="flex flex-wrap items-center gap-2 text-sm font-medium text-shehealy-muted"
                >
                  {navLinks.map((link) => {
                    const active = link.href === "/about";

                    return (
                      <Link
                        key={link.label}
                        href={link.href}
                        className={`rounded-full px-4 py-2 transition ${
                          active
                            ? "bg-white text-shehealy-ink shadow-[0_10px_24px_rgba(109,87,146,0.1)]"
                            : "hover:bg-white/70 hover:text-shehealy-ink"
                        }`}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </header>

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
                    href="/auth?next=/patient/doctors&type=patient"
                    className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_22px_40px_rgba(49,41,63,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32]"
                  >
                    Book a Consultation
                  </Link>
                  <Link
                    href="/saheli-session"
                    className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/70 bg-white/82 px-7 text-base font-semibold text-shehealy-ink shadow-[0_10px_28px_rgba(114,92,149,0.08)] transition duration-300 hover:-translate-y-0.5 hover:bg-white"
                  >
                    Start with Saheli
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
                <div className="relative overflow-hidden rounded-[2.3rem] border border-white/55 bg-white/60 p-4 shadow-[0_34px_95px_rgba(110,87,145,0.18)] backdrop-blur-xl">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(254,237,246,0.95),transparent_26%),radial-gradient(circle_at_bottom_left,rgba(219,201,255,0.82),transparent_30%)]" />
                  <div className="relative grid gap-4">
                    <div className="rounded-[1.8rem] border border-white/65 bg-white/78 p-6 shadow-[0_16px_42px_rgba(110,87,145,0.12)]">
                      <div className="flex items-center gap-3 text-shehealy-lilac-500">
                        <CareArcIcon />
                        <p className="text-sm font-semibold uppercase tracking-[0.22em]">
                          Founding mission
                        </p>
                      </div>
                      <p className="mt-5 font-display text-3xl font-medium leading-tight tracking-[-0.05em] text-shehealy-ink">
                        We are here to offer expert care in a safe, private, and
                        compassionate space.
                      </p>
                      <p className="mt-4 text-sm leading-7 text-shehealy-muted">
                        Founded by Dr. Geetika and Dr. Devesh Rawat, SheHealy
                        was created to help women access personalized care
                        without hesitation.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {supportThemes.slice(0, 2).map((theme) => (
                        <article
                          key={theme.title}
                          className="rounded-[1.6rem] border border-white/65 bg-[linear-gradient(180deg,rgba(255,255,255,0.86),rgba(247,242,255,0.82))] p-5 shadow-[0_12px_28px_rgba(110,87,145,0.1)]"
                        >
                          <p className="text-sm font-semibold text-shehealy-ink">
                            {theme.title}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-shehealy-muted">
                            {theme.body}
                          </p>
                        </article>
                      ))}
                    </div>

                    <div className="rounded-[1.6rem] border border-shehealy-accent-border bg-shehealy-accent-soft px-5 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-shehealy-rose-text">
                        Care you can access here
                      </p>
                      <p className="mt-2 text-sm leading-7 text-shehealy-ink">
                        From physiotherapy and gynecology to general physician
                        care and mental health support, we are building a place
                        where women can reach the right help with more ease and
                        confidence.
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
            <div className="grid gap-8 lg:grid-cols-[0.86fr_1.14fr] lg:gap-14">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                  Why we exist
                </p>
                <h2 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                  We exist for the things women often carry quietly.
                </h2>
                <p className="mt-6 max-w-xl text-base leading-8 text-shehealy-muted">
                  Sometimes what you are carrying does not fit neatly into a
                  label. It may feel like stress, panic, irritation, emotional
                  exhaustion, loneliness, or simply too much all at once. We
                  created SheHealy so you can begin from that truth and still
                  find meaningful support.
                </p>

                <div className="relative mt-8 overflow-hidden rounded-[2rem] border border-white/70 bg-white/76 p-3 shadow-[0_22px_54px_rgba(109,87,146,0.1)] backdrop-blur-xl">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,232,241,0.54),transparent_22%),radial-gradient(circle_at_bottom_right,rgba(221,205,255,0.52),transparent_30%)]" />
                  <div className="relative overflow-hidden rounded-[1.5rem]">
                    <Image
                      src="https://images.pexels.com/photos/8011797/pexels-photo-8011797.jpeg?auto=compress&cs=tinysrgb&w=1200"
                      alt="A woman sitting thoughtfully on the floor, reflecting through emotional stress"
                      width={1200}
                      height={840}
                      sizes="(min-width: 1024px) 36vw, 100vw"
                      className="h-72 w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,rgba(49,41,63,0),rgba(49,41,63,0.76))] px-5 pb-5 pt-14">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/72">
                        Emotional safety
                      </p>
                      <p className="mt-2 max-w-md font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-white">
                        You do not have to carry everything alone before asking
                        for care.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4">
                {supportThemes.map((theme, index) => (
                  <SectionReveal
                    key={theme.title}
                    delay={0.06 * index}
                    className="rounded-[2rem] border border-shehealy-line bg-white/72 shadow-[0_16px_40px_rgba(109,87,146,0.08)] backdrop-blur-lg"
                  >
                    <motion.button
                      type="button"
                      whileHover={{ y: -4 }}
                      transition={{ duration: 0.24 }}
                      onClick={() => setActiveSupportTheme(theme)}
                      className="group flex h-full w-full cursor-pointer flex-col items-start px-6 py-6 text-left transition duration-300 hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    >
                      <div className="flex w-full items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                            Chapter {index + 1}
                          </p>
                          <h3 className="mt-3 text-xl font-semibold text-shehealy-ink">
                            {theme.title}
                          </h3>
                        </div>
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-shehealy-line bg-shehealy-surface-tint text-shehealy-ink transition group-hover:bg-white">
                          <ChevronRightIcon />
                        </span>
                      </div>
                      <p className="mt-4 max-w-2xl text-sm leading-7 text-shehealy-muted">
                        {theme.body}
                      </p>
                      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-500">
                        Tap to explore more
                      </p>
                    </motion.button>
                  </SectionReveal>
                ))}
              </div>
            </div>
          </div>
        </SectionReveal>

        <SectionReveal
          as="section"
          className="relative overflow-hidden px-6 py-20 sm:px-8 lg:px-10"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(247,216,234,0.36),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.3),rgba(247,242,255,0.54))]" />
          <div className="relative mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                The founders
              </p>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                SheHealy was built by people who saw the gaps in care up close.
              </h2>
              <p className="mt-6 text-base leading-8 text-shehealy-muted">
                Behind the platform are real clinical journeys, real patient
                conversations, and a shared belief that women deserve care that
                feels more understanding from the very beginning.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              {founderStories.map((founder) => (
                <article
                  key={founder.name}
                  className="rounded-[2.2rem] border border-white/70 bg-white/78 p-7 shadow-[0_22px_55px_rgba(109,87,146,0.1)] backdrop-blur-xl"
                >
                  <div className="mb-6 flex items-start justify-between gap-5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-shehealy-rose-text">
                        {founder.role}
                      </p>
                      <h3 className="mt-3 font-display text-3xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                        {founder.name}
                      </h3>
                      <p className="mt-2 text-sm font-medium tracking-[0.02em] text-shehealy-muted">
                        {founder.qualification}
                      </p>
                    </div>

                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-white/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(247,242,255,0.88))] shadow-[0_16px_34px_rgba(109,87,146,0.16)] sm:h-28 sm:w-28">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,232,241,0.42),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(221,205,255,0.38),transparent_38%)]" />
                      <Image
                        src={founder.imageSrc}
                        alt={founder.imageAlt}
                        fill
                        sizes="112px"
                        className="object-cover object-top"
                      />
                    </div>
                  </div>
                  <p className="mt-4 text-lg font-medium leading-8 text-shehealy-ink">
                    {founder.heading}
                  </p>
                  <p className="mt-4 text-sm leading-7 text-shehealy-muted">
                    {founder.body}
                  </p>
                  <div className="mt-6 grid gap-3">
                    {founder.highlights.map((highlight) => (
                      <div
                        key={highlight}
                        className="rounded-[1.25rem] border border-shehealy-line bg-shehealy-surface-tint px-4 py-3 text-sm leading-6 text-shehealy-ink"
                      >
                        {highlight}
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </SectionReveal>

        <SectionReveal as="section" className="px-6 py-20 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-14">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                How care should feel
              </p>
              <h2 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                What we offer is not just access to care. It is a different
                feeling around care.
              </h2>
              <p className="mt-6 text-base leading-8 text-shehealy-muted">
                We want the experience to feel calm, respectful, and reassuring.
                When you are already carrying a lot, even the way a platform
                speaks to you matters. That is why we keep the experience warm,
                clear, and easy to move through.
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
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: 22, scale: 0.98 }
                    }
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.5,
                      delay: prefersReducedMotion ? 0 : index * 0.08,
                      ease: homepageEase,
                    }}
                    whileHover={
                      prefersReducedMotion
                        ? undefined
                        : {
                            y: -6,
                            boxShadow: "0 24px 54px rgba(109,87,146,0.14)",
                            borderColor: "rgba(174,135,239,0.28)",
                          }
                    }
                    className="rounded-[1.8rem] border border-shehealy-line bg-white/74 p-6 shadow-[0_18px_42px_rgba(109,87,146,0.08)] transition-[box-shadow,border-color] duration-300"
                  >
                    <div>
                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? undefined
                            : { y: [0, -4, 0], rotate: [0, -2, 2, 0] }
                        }
                        transition={{
                          duration: 5.5 + index,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                        className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${principle.accentClass}`}
                      >
                        <Icon />
                      </motion.div>
                    </div>
                    <p className="mt-5 text-lg font-semibold leading-7 text-shehealy-ink">
                      {principle.title}
                    </p>
                    <p className="mt-3 text-sm leading-7 text-shehealy-muted">
                      {principle.body}
                    </p>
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
                <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
                  Reach out
                </p>
                <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-5xl">
                  Your health. Your pace. Your next step.
                </h2>
                <p className="mt-5 max-w-3xl text-base leading-8 text-shehealy-muted">
                  If you are ready, we are here to help you take the next step
                  toward support. You can explore doctors, begin with Saheli,
                  and choose the kind of care that feels right for you today.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/auth?next=/patient/doctors&type=patient"
                  className="inline-flex min-h-14 items-center justify-center rounded-full bg-shehealy-ink px-7 text-base font-semibold text-white shadow-[0_18px_38px_rgba(49,41,63,0.2)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#241b32]"
                >
                  Find a Doctor
                </Link>
                <Link
                  href="/auth?type=patient"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border border-shehealy-line bg-white/82 px-7 text-base font-semibold text-shehealy-ink transition duration-300 hover:-translate-y-0.5 hover:bg-white"
                >
                  Patient Access
                </Link>
              </div>
            </div>

            <div className="mt-8 grid gap-3 md:grid-cols-5">
              {contactPoints.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.25rem] border border-shehealy-line bg-white/72 px-4 py-3 text-sm leading-6 text-shehealy-ink"
                >
                  {item}
                </div>
              ))}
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
