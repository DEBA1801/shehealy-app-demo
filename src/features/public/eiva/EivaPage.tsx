"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { homepageEase } from "@/src/features/public/homepage/motion";
import {
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const feelingBullets = [
  "The overthinking that will not quiet down.",
  "The loneliness that is difficult to name.",
  "The feelings you are not ready to say aloud.",
] as const;

const featureCards = [
  {
    title: "Listens first",
    body: "A thoughtful space to express what is on your mind, without pressure.",
    icon: "heart",
  },
  {
    title: "Gentle check-ins",
    body: "Small prompts that encourage reflection and emotional awareness.",
    icon: "sparkle",
  },
  {
    title: "Grounding tools",
    body: "Simple exercises designed to help you pause and feel more settled.",
    icon: "lotus",
  },
  {
    title: "Here when needed",
    body: "A calm starting point, whether it is early morning or late at night.",
    icon: "moon",
  },
  {
    title: "Privacy minded",
    body: "Built with care around emotional wellbeing, safety, and personal data.",
    icon: "shield",
  },
  {
    title: "Human care matters",
    body: "Clear pathways toward qualified support whenever more help is needed.",
    icon: "people",
  },
] as const;

const reactionOptions = [
  "I’d talk to Eiva",
  "I want a desk companion",
  "The memory idea feels special",
  "I’d share how I’m feeling",
] as const;

const placementOptions = [
  "Work desk",
  "Bedside table",
  "In my bag",
  "A quiet corner at home",
] as const;

const reactionNotes: Record<(typeof reactionOptions)[number], string> = {
  "I’d talk to Eiva":
    "You are pointing us toward an Eiva that feels emotionally safe, immediate, and easy to open up to.",
  "I want a desk companion":
    "You are helping shape Eiva as a calm, visible presence woven into everyday life.",
  "The memory idea feels special":
    "Being remembered can make support feel more personal, continuous, and human.",
  "I’d share how I’m feeling":
    "Eiva should feel inviting and low-pressure, especially in moments that are hard to explain.",
};

const placementNotes: Record<(typeof placementOptions)[number], string> = {
  "Work desk":
    "A desk companion could offer a grounding pause during stressful or distracted moments.",
  "Bedside table":
    "A bedside Eiva could support gentle check-ins, winding down, and quieter evenings.",
  "In my bag":
    "A portable Eiva could feel like a familiar emotional anchor that travels with you.",
  "A quiet corner at home":
    "A home setting gives Eiva a softer presence within comforting daily routines.",
};

const chatScript = [
  {
    sender: "eiva" as const,
    text: "Hi, I’m Eiva. How are you feeling today?",
    delay: 700,
  },
  {
    sender: "user" as const,
    text: "A little overwhelmed. There is a lot on my mind.",
    delay: 2300,
  },
  {
    sender: "eiva" as const,
    text: "That sounds heavy. We can slow it down together—one thought at a time.",
    delay: 4300,
  },
  {
    sender: "eiva" as const,
    text: "Would a short breathing exercise or a quiet place to write feel better?",
    delay: 6800,
  },
] as const;

type IconKind = (typeof featureCards)[number]["icon"];

function HeartIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 20.2 4.85 13.4a4.82 4.82 0 0 1 6.83-6.82L12 7l.32-.42a4.82 4.82 0 1 1 6.83 6.82L12 20.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SparkleIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="m12 3 1.35 5.65L19 10l-5.65 1.35L12 17l-1.35-5.65L5 10l5.65-1.35Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FeatureIcon({ kind }: { kind: IconKind }) {
  const paths: Record<
    Exclude<IconKind, "heart" | "sparkle">,
    React.ReactNode
  > = {
    lotus: (
      <path d="M12 5.5c1.7 1.7 2.55 3.48 2.55 5.35 0 2.45-1.7 4.6-2.55 5.4-.85-.8-2.55-2.95-2.55-5.4C9.45 8.98 10.3 7.2 12 5.5Zm0 10.75c2.05 2.05 4.55 3.05 7.5 3-1.45-3.45-3.95-5.18-7.5-5.18s-6.05 1.73-7.5 5.18c2.95.05 5.45-.95 7.5-3Z" />
    ),
    moon: <path d="M17.5 16.2A7.5 7.5 0 0 1 7.8 6.5a8 8 0 1 0 9.7 9.7Z" />,
    shield: (
      <path d="M12 4.5 18.5 7v4.95c0 3.9-2.66 6.92-6.5 7.95-3.84-1.03-6.5-4.05-6.5-7.95V7L12 4.5Z" />
    ),
    people: (
      <>
        <circle cx="9" cy="9" r="3" />
        <path d="M3.8 19c.6-3.1 2.35-4.65 5.2-4.65s4.6 1.55 5.2 4.65M15 7.1a2.7 2.7 0 0 1 0 5.3M16.1 14.5c2.2.35 3.55 1.85 4.1 4.5" />
      </>
    ),
  };

  if (kind === "heart") return <HeartIcon />;
  if (kind === "sparkle") return <SparkleIcon />;

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths[kind]}
      </g>
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="M11 5 6 9H2v6h4l5 4V5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="m17 9 5 6m0-6-5 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M15.5 8.5a5 5 0 0 1 0 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function ButtonLink({
  href,
  label,
  variant = "primary",
  onClick,
}: {
  href?: string;
  label: string;
  variant?: "primary" | "secondary";
  onClick?: () => void;
}) {
  const classes =
    variant === "primary"
      ? "bg-shehealy-lilac-500 text-white shadow-[0_14px_30px_rgba(174,135,239,0.28)] hover:bg-[#9a73dc]"
      : "border border-shehealy-line-strong bg-white/80 text-shehealy-ink hover:border-shehealy-lilac-300 hover:bg-white";

  const content = (
    <span
      className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition duration-200 sm:w-auto ${classes}`}
    >
      {label}
      {variant === "primary" ? <ArrowIcon /> : null}
    </span>
  );

  return href ? (
    <Link
      href={href}
      className="block w-full cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 sm:w-auto"
    >
      {content}
    </Link>
  ) : (
    <button
      type="button"
      onClick={onClick}
      className="w-full cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 sm:w-auto"
    >
      {content}
    </button>
  );
}

function AnimatedChatSimulator() {
  const shouldReduceMotion = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState(
    shouldReduceMotion ? chatScript.length : 0,
  );
  const [isTyping, setIsTyping] = useState(!shouldReduceMotion);
  const messageAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shouldReduceMotion) return;

    const timers = chatScript.map((message, index) =>
      window.setTimeout(() => {
        setVisibleCount(index + 1);
        setIsTyping(index < chatScript.length - 1);
      }, message.delay),
    );
    const resetTimer = window.setTimeout(() => {
      setVisibleCount(0);
      setIsTyping(true);
    }, 11000);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearTimeout(resetTimer);
    };
  }, [shouldReduceMotion, visibleCount === 0]);

  useEffect(() => {
    messageAreaRef.current?.scrollTo({
      top: messageAreaRef.current.scrollHeight,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  }, [shouldReduceMotion, visibleCount]);

  return (
    <div className="flex h-[30rem] flex-col rounded-[2rem] border border-white/80 bg-[#fffefd] p-4 shadow-[0_30px_80px_rgba(45,32,63,0.2)] sm:p-6">
      <div className="flex items-center justify-between border-b border-shehealy-line-soft pb-4">
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-10 overflow-hidden rounded-full bg-shehealy-lilac-100">
            <Image
              src="/images/eiva/eiva.png"
              alt="Eiva"
              fill
              sizes="2.5rem"
              className="object-contain p-1"
            />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-shehealy-ink">
              Eiva
            </p>
            <p className="flex items-center gap-1.5 text-[0.7rem] font-medium text-shehealy-success-text">
              <span className="h-1.5 w-1.5 rounded-full bg-[#79aa89]" />
              Here with you
            </p>
          </div>
        </div>
        <span className="rounded-full bg-shehealy-lilac-50 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-shehealy-lilac-500">
          Preview
        </span>
      </div>

      <div
        ref={messageAreaRef}
        className="no-scrollbar flex-1 space-y-3 overflow-y-auto py-5"
        aria-live="polite"
      >
        {chatScript.slice(0, visibleCount).map((message, index) => (
          <motion.div
            key={`${message.sender}-${index}`}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${message.sender === "eiva" ? "justify-start" : "justify-end"}`}
          >
            <div
              className={`max-w-[86%] rounded-[1.35rem] px-4 py-3 text-sm leading-6 ${
                message.sender === "eiva"
                  ? "rounded-tl-sm bg-[#f4eff8] text-shehealy-ink"
                  : "rounded-tr-sm bg-shehealy-ink text-white"
              }`}
            >
              {message.text}
            </div>
          </motion.div>
        ))}
        {isTyping ? (
          <div className="flex justify-start">
            <div
              className="flex gap-1 rounded-full bg-[#f4eff8] px-4 py-3"
              aria-label="Eiva is typing"
            >
              {[0, 1, 2].map((dot) => (
                <motion.span
                  key={dot}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { opacity: [0.35, 1, 0.35] }
                  }
                  transition={{
                    duration: 1.2,
                    repeat: Infinity,
                    delay: dot * 0.18,
                  }}
                  className="h-1.5 w-1.5 rounded-full bg-shehealy-muted"
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <Link
        href="/eiva-session"
        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-shehealy-lilac-500 px-5 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(174,135,239,0.24)] transition duration-200 hover:bg-[#9a73dc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2"
      >
        Start a conversation
        <ArrowIcon />
      </Link>
    </div>
  );
}

function WaitlistModal({
  isOpen,
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCount: number, message: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/eiva/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          city: city.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || "Something went wrong. Please try again.",
        );

      onSuccess(data.count, `Thank you, ${name}. You’re on the Eiva waitlist.`);
      setName("");
      setEmail("");
      setCity("");
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to join the waitlist.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.button
            type="button"
            aria-label="Close waitlist form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-shehealy-ink/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: homepageEase }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="waitlist-title"
            className="relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-white/70 bg-[#fffdf9] p-6 shadow-[0_35px_90px_rgba(36,27,50,0.28)] sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-5 top-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-shehealy-line bg-white text-lg text-shehealy-muted transition hover:text-shehealy-ink"
            >
              ×
            </button>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-shehealy-lilac-500">
              Early interest
            </p>
            <h2
              id="waitlist-title"
              className="mt-3 max-w-sm font-display text-3xl font-semibold tracking-[-0.04em] text-shehealy-ink"
            >
              Meet the future of Eiva.
            </h2>
            <p className="mt-3 text-sm leading-6 text-shehealy-muted">
              Join the physical companion waitlist. There is no payment or
              commitment.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-3">
              {[
                {
                  label: "Name",
                  type: "text",
                  value: name,
                  setValue: setName,
                  autoComplete: "name",
                },
                {
                  label: "Email",
                  type: "email",
                  value: email,
                  setValue: setEmail,
                  autoComplete: "email",
                },
                {
                  label: "City",
                  type: "text",
                  value: city,
                  setValue: setCity,
                  autoComplete: "address-level2",
                },
              ].map((field) => (
                <label key={field.label} className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-shehealy-ink">
                    {field.label}
                  </span>
                  <input
                    required
                    type={field.type}
                    value={field.value}
                    autoComplete={field.autoComplete}
                    onChange={(event) => field.setValue(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-shehealy-line-strong bg-white px-4 text-sm text-shehealy-ink outline-none transition focus:border-shehealy-lilac-400 focus:ring-2 focus:ring-shehealy-lilac-100"
                  />
                </label>
              ))}
              {errorMessage ? (
                <p className="rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">
                  {errorMessage}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-shehealy-lilac-500 px-6 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(174,135,239,0.24)] transition hover:bg-[#9a73dc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Joining…" : "Join the waitlist"}
              </button>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function EivaPage() {
  const shouldReduceMotion = useReducedMotion();
  const [selectedReaction, setSelectedReaction] = useState<
    (typeof reactionOptions)[number] | null
  >(null);
  const [selectedPlacement, setSelectedPlacement] = useState<
    (typeof placementOptions)[number] | null
  >(null);
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetch("/api/eiva/waitlist")
      .then((response) => response.json())
      .then((data) =>
        setWaitlistCount(typeof data.count === "number" ? data.count : 0),
      )
      .catch(() => setWaitlistCount(0));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    videoRef.current?.play().catch(() => undefined);
  }, []);

  const feedbackSummary = useMemo(() => {
    if (!selectedReaction && !selectedPlacement) {
      return "Choose what resonates with you. Your response helps us understand what Eiva could become.";
    }
    return [
      selectedReaction ? reactionNotes[selectedReaction] : null,
      selectedPlacement ? placementNotes[selectedPlacement] : null,
    ]
      .filter(Boolean)
      .join(" ");
  }, [selectedPlacement, selectedReaction]);

  return (
    <main className="min-h-screen overflow-hidden bg-[#fbf8f4] text-shehealy-ink">
      <section className="relative border-b border-[#e8dfd8]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_20%,rgba(221,204,248,0.65),transparent_28%),radial-gradient(circle_at_8%_5%,rgba(249,221,231,0.55),transparent_22%),linear-gradient(180deg,#fffdf9_0%,#f8f1ed_100%)]" />
          <div className="absolute left-[9%] top-40 h-32 w-32 rounded-full border border-[#d9c9bd]/50" />
          <div className="absolute -right-20 top-20 h-80 w-80 rounded-full border border-white/60" />
        </div>

        <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-2 sm:px-8 lg:px-10 lg:pb-16">
          <PublicSiteHeader
            navLinks={publicMarketingNavLinks}
            currentPath="/eiva"
          />

          <div className="grid items-center gap-10 pt-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:pt-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: homepageEase }}
              className="mx-auto max-w-2xl text-center lg:mx-0 lg:text-left"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#ddcfe7] bg-white/70 px-3.5 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#775d8e] shadow-sm backdrop-blur-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#eee4f8] text-[#795b99]">
                  <SparkleIcon className="h-3.5 w-3.5" />
                </span>
                Introducing Eiva
              </div>

              <h1 className="mt-6 font-display text-5xl font-semibold leading-[0.98] tracking-[-0.06em] text-shehealy-ink sm:text-6xl lg:text-[5rem]">
                A softer place for what you’re carrying.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-shehealy-muted sm:text-lg sm:leading-8">
                Meet Eiva.{" "}
                <strong>
                  An emotionally intelligent virtual assistant designed
                </strong>{" "}
                to listen, help you reflect, and make difficult moments feel a
                little less lonely.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <ButtonLink href="/eiva-session" label="Talk with Eiva" />
                <ButtonLink
                  href="#how-eiva-helps"
                  label="Discover how she helps"
                  variant="secondary"
                />
              </div>

              <div className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-medium text-shehealy-muted lg:justify-start">
                {[
                  "Private by design",
                  "Available any time",
                  "Built with care",
                ].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#9b7ab9]" />
                    {item}
                  </span>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, ease: homepageEase }}
              className="relative mx-auto w-full max-w-[38rem] pb-5 lg:mx-0 lg:ml-auto"
            >
              <div className="relative aspect-[5/4] overflow-hidden rounded-[2.5rem] border border-white/80 bg-[linear-gradient(145deg,#ede2f3,#f8efeb_65%,#eadcf4)] shadow-[0_35px_90px_rgba(82,59,105,0.18)]">
                <div className="absolute inset-x-8 bottom-0 top-5 rounded-t-[11rem] border border-white/60 bg-white/25" />
                <motion.div
                  animate={shouldReduceMotion ? undefined : { y: [0, -8, 0] }}
                  transition={{
                    duration: 7,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="absolute inset-0 flex items-end justify-center"
                >
                  <video
                    ref={videoRef}
                    src="/images/eiva/eiva-hero-video.mp4"
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                </motion.div>
                <button
                  type="button"
                  onClick={() => setIsMuted((current) => !current)}
                  aria-label={isMuted ? "Unmute Eiva video" : "Mute Eiva video"}
                  className="absolute bottom-5 right-5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/80 bg-white/80 text-shehealy-ink shadow-sm backdrop-blur-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                >
                  <VolumeIcon muted={isMuted} />
                </button>
              </div>

              <div className="absolute -bottom-1 left-3 max-w-[14rem] rounded-2xl border border-white/80 bg-[#fffdf9]/95 p-4 shadow-[0_18px_45px_rgba(65,48,82,0.14)] backdrop-blur-lg sm:-left-6 sm:bottom-8">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#8f70ac]">
                  A gentle beginning
                </p>
                <p className="mt-2 font-display text-base font-semibold leading-5 text-shehealy-ink">
                  “You don’t have to explain everything at once.”
                </p>
              </div>
              <div className="absolute right-3 top-4 rounded-full border border-white/80 bg-white/90 px-4 py-2 text-xs font-semibold text-shehealy-ink shadow-sm sm:-right-4 sm:top-10">
                Emotionally Intelligent Virtual Assistant
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section
        aria-label="Eiva principles"
        className="border-b border-[#e8dfd8] bg-[#fffdf9] px-5 py-5 sm:px-8"
      >
        <div className="mx-auto grid max-w-7xl divide-y divide-[#e9e0d9] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            ["01", "Listen before guiding"],
            ["02", "Support without judgement"],
            ["03", "Encourage human care"],
          ].map(([number, label]) => (
            <div
              key={number}
              className="flex items-center gap-4 px-4 py-3 sm:justify-center sm:py-1"
            >
              <span className="font-display text-xs font-bold text-[#a283ba]">
                {number}
              </span>
              <span className="text-sm font-semibold text-shehealy-ink">
                {label}
              </span>
            </div>
          ))}
        </div>
      </section>

      <SectionReveal
        as="section"
        id="how-eiva-helps"
        className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8e70aa]">
              For the moments between moments
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              It&apos;s okay to feel everything.
            </h2>
            <p className="mt-5 text-base leading-7 text-shehealy-muted">
              Some days call for answers. Others simply need a calm place to
              begin. Eiva is being shaped for the thoughts that arrive before
              you know what to do with them.
            </p>
            <ul className="mt-7 space-y-3">
              {feelingBullets.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-6 text-shehealy-muted"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eee4f5] text-[#7e6098]">
                    <SparkleIcon className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-[1.08fr_0.92fr] gap-3 sm:gap-4">
            <div className="relative row-span-2 min-h-[26rem] overflow-hidden rounded-[2rem] bg-[linear-gradient(160deg,#e9dcf2,#f7ece5)]">
              <Image
                src="/images/eiva/eiva_notebook.png"
                alt="Eiva beside a journal"
                fill
                sizes="(max-width: 1024px) 55vw, 24rem"
                className="object-contain p-4"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/70 bg-white/80 p-4 backdrop-blur-md">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#8e70aa]">
                  A place to reflect
                </p>
                <p className="mt-1 text-sm font-semibold text-shehealy-ink">
                  Untangle one thought at a time.
                </p>
              </div>
            </div>
            <div className="relative min-h-[12rem] overflow-hidden rounded-[2rem] bg-[#e8efe5]">
              <Image
                src="/images/eiva/eiva_plant.png"
                alt="Eiva plant companion"
                fill
                sizes="14rem"
                className="object-contain p-3"
              />
            </div>
            <div className="flex min-h-[12rem] flex-col justify-between rounded-[2rem] bg-shehealy-ink p-5 text-white sm:p-6">
              <HeartIcon className="h-6 w-6 text-[#e8bdd5]" />
              <p className="font-display text-lg font-medium leading-6">
                Sometimes being heard is the first small shift.
              </p>
            </div>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal
        as="section"
        id="chat-widget"
        className="bg-[#342b41] px-5 py-16 text-white sm:px-8 sm:py-20 lg:px-10"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-16">
          <div className="max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d9b8ee]">
              A glimpse of Eiva
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              How are you feeling today?
            </h2>
            <p className="mt-5 text-base leading-7 text-white/68">
              Start wherever you are. Eiva listens first, responds gently, and
              offers practical next steps without rushing the conversation.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <p className="font-display text-2xl font-semibold">24/7</p>
                <p className="mt-1 text-xs leading-5 text-white/60">
                  A calm starting point, whenever you need it.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <p className="font-display text-2xl font-semibold">Private</p>
                <p className="mt-1 text-xs leading-5 text-white/60">
                  Designed around trust, safety, and care.
                </p>
              </div>
            </div>
          </div>
          <AnimatedChatSimulator />
        </div>
      </SectionReveal>

      <SectionReveal
        as="section"
        className="px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      >
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#8e70aa]">
              Thoughtful by design
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              What makes Eiva different?
            </h2>
          </div>

          <div className="mt-10 grid overflow-hidden rounded-[2.2rem] border border-[#e4d9d2] bg-[#fffdf9] lg:grid-cols-[0.88fr_1.12fr]">
            <div className="relative min-h-[24rem] overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#f7eef8_0%,#e6d7ef_54%,#d8c5e4_100%)] lg:min-h-[36rem]">
              <div className="absolute inset-8 rounded-full border border-white/50" />
              <Image
                src="/images/eiva/eiva_blinking.png"
                alt="Eiva companion concept"
                fill
                sizes="(max-width: 1024px) 100vw, 32rem"
                className="object-contain p-6"
              />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/70 bg-white/75 p-4 backdrop-blur-md">
                <p className="text-xs font-semibold text-shehealy-ink">
                  Built Responsibly
                </p>
                <p className="mt-1 text-xs leading-5 text-shehealy-muted">
                  Emotional support should feel warm—and have clear boundaries.
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2">
              {featureCards.map((card, index) => (
                <div
                  key={card.title}
                  className={`p-6 sm:p-7 ${index < 4 ? "border-b border-[#ece3dc]" : ""} ${index % 2 === 0 ? "sm:border-r sm:border-[#ece3dc]" : ""}`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f0e7f5] text-[#765b90]">
                    <FeatureIcon kind={card.icon} />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold text-shehealy-ink">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-shehealy-muted">
                    {card.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal
        as="section"
        className="px-5 pb-16 sm:px-8 sm:pb-20 lg:px-10"
      >
        <div className="relative mx-auto grid max-w-7xl overflow-hidden rounded-[2.5rem] bg-[linear-gradient(125deg,#eadcf1,#f7e9e3_58%,#ede2f4)] px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:px-14">
          <div className="relative mx-auto aspect-square w-full max-w-[22rem]">
            <div className="absolute inset-10 rounded-full bg-white/50 blur-2xl" />
            <Image
              src="/images/eiva/eiva.png"
              alt="Eiva remembering a previous conversation"
              fill
              sizes="22rem"
              className="object-contain"
            />
          </div>
          <div className="relative text-center lg:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7d6096]">
              A future with continuity
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
              Imagine having a companion who remembers.
            </h2>
            <blockquote className="mt-6 border-l-2 border-[#a889bd] pl-5 text-left font-display text-xl leading-8 text-shehealy-ink">
              “I remember yesterday felt difficult. How are you feeling today?”
            </blockquote>
            <p className="mt-5 text-sm leading-6 text-shehealy-muted">
              Future versions may support a more continuous journey—with clear
              consent and privacy choices at every step.
            </p>
          </div>
        </div>
      </SectionReveal>

      <SectionReveal
        as="section"
        id="interest"
        className="border-y border-[#e5dbd3] bg-[#f3ece6] px-5 py-16 sm:px-8 sm:py-20 lg:px-10"
      >
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-12">
            <div className="text-center lg:text-left">
              <div className="relative mx-auto aspect-square w-full max-w-[25rem] lg:mx-0">
                <div className="absolute inset-8 rounded-full bg-[#e0cde9]/65 blur-2xl" />
                <Image
                  src="/images/eiva/eiva-hug.png"
                  alt="Eiva hugging mascot"
                  fill
                  sizes="(max-width: 1024px) 25rem, 28rem"
                  className="object-contain"
                />
              </div>
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#8e70aa]">
                Help shape what comes next
              </p>
              <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] sm:text-5xl">
                The future of support may feel a little more personal.
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-shehealy-muted lg:mx-0">
                We are exploring how Eiva could move from screen to space. Tell
                us what would feel meaningful in your life.
              </p>
            </div>

            <div
              id="share-thoughts"
              className="rounded-[2rem] border border-white/80 bg-[#fffdf9] p-5 shadow-[0_24px_65px_rgba(80,60,95,0.1)] sm:p-7"
            >
              <div className="grid gap-6 md:grid-cols-2">
                <fieldset>
                  <legend className="text-sm font-semibold text-shehealy-ink">
                    What feels most compelling?
                  </legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {reactionOptions.map((option) => {
                      const selected = selectedReaction === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSelectedReaction(option)}
                          aria-pressed={selected}
                          className={`min-h-11 cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition duration-200 ${
                            selected
                              ? "border-[#9f7bb8] bg-[#ede2f3] text-[#634b77]"
                              : "border-[#e4dad3] bg-white text-shehealy-muted hover:border-[#cdb9d8] hover:text-shehealy-ink"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-sm font-semibold text-shehealy-ink">
                    Where might Eiva belong?
                  </legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {placementOptions.map((option) => {
                      const selected = selectedPlacement === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSelectedPlacement(option)}
                          aria-pressed={selected}
                          className={`min-h-11 cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition duration-200 ${
                            selected
                              ? "border-[#9f7bb8] bg-[#ede2f3] text-[#634b77]"
                              : "border-[#e4dad3] bg-white text-shehealy-muted hover:border-[#cdb9d8] hover:text-shehealy-ink"
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <div className="mt-6 rounded-2xl bg-[#f5eff3] p-5">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#86699c]">
                  Your signal
                </p>
                <p className="mt-2 text-sm leading-6 text-shehealy-muted">
                  {feedbackSummary}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <ButtonLink
                  onClick={() => setIsWaitlistModalOpen(true)}
                  label="Join the physical Eiva waitlist"
                />
                <ButtonLink
                  href="/eiva-session"
                  label="Try Eiva now"
                  variant="secondary"
                />
              </div>
              <p className="mt-4 text-xs text-shehealy-muted">
                {waitlistCount === null
                  ? "Loading early-interest count…"
                  : `${(10000 + waitlistCount).toLocaleString()} people have shared early interest.`}
              </p>
            </div>
          </div>
        </div>
      </SectionReveal>

      <section
        aria-labelledby="eiva-clinical-disclaimer-title"
        className="bg-[#fffdf9] px-5 py-10 sm:px-8 lg:px-10"
      >
        <div className="mx-auto max-w-7xl rounded-2xl border border-[#e4dad3] bg-white px-5 py-5 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f0e7f5] text-[#765b90]">
              <FeatureIcon kind="shield" />
            </span>
            <div>
              <h2
                id="eiva-clinical-disclaimer-title"
                className="font-display text-base font-semibold text-shehealy-ink"
              >
                Clinical disclaimer
              </h2>
              <p className="mt-2 text-xs leading-5 text-shehealy-muted">
                SheHealy provides mental health support services, including
                PHQ-9 and GAD-7 screening. These are screening tools only and
                are not a clinical diagnosis. EIVA is an AI emotional-support
                tool and is not a substitute for care from a qualified mental
                health professional. EIVA and the platform&apos;s screening
                features do not diagnose, treat, prescribe medication, or
                provide emergency services.
              </p>
              <p className="mt-2 text-[0.68rem] leading-5 text-shehealy-muted">
                SheHealy provides its digital services with regard to the Mental
                Healthcare Act, 2017 and the Telemedicine Practice Guidelines,
                2020.
              </p>
            </div>
          </div>
        </div>
      </section>

      <WaitlistModal
        isOpen={isWaitlistModalOpen}
        onClose={() => setIsWaitlistModalOpen(false)}
        onSuccess={(newCount, message) => {
          setWaitlistCount(newCount);
          setToast(message);
        }}
      />

      <MinimalFooter />

      <AnimatePresence>
        {toast ? (
          <motion.div
            initial={{ opacity: 0, y: 24, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 16, x: "-50%" }}
            className="fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl border border-white/80 bg-white/90 px-4 py-3 text-sm font-semibold text-shehealy-ink shadow-[0_20px_55px_rgba(49,41,63,0.2)] backdrop-blur-xl"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#e8f3ea] text-[#4f765b]">
              <HeartIcon className="h-4 w-4" />
            </span>
            {toast}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
  );
}
