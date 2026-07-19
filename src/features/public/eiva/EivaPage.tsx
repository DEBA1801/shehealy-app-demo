"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState, useEffect, useRef } from "react";

import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { homepageEase } from "@/src/features/public/homepage/motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import {
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import EivaConceptModal from "@/src/features/public/eiva/EivaConceptModal";

const feelingBullets = [
  "The overthinking.",
  "The loneliness.",
  "The anxiety that arrives for no reason.",
  "The feelings you can't quite explain.",
] as const;

const featureCards = [
  {
    title: "Listens First",
    body: "Eiva is designed to listen and understand before offering guidance.",
    icon: "heart",
  },
  {
    title: "Checks In",
    body: "Gentle check-ins that encourage reflection and self-awareness.",
    icon: "sprout",
  },
  {
    title: "Grows With You",
    body: "Future versions may remember your journey and support you better over time.",
    icon: "star",
  },
  {
    title: "Guided Support",
    body: "Exercises and tools to help you feel calmer and more grounded.",
    icon: "lotus",
  },
  {
    title: "Always Here",
    body: "Available day or night, whenever you need a safe space.",
    icon: "moon",
  },
  {
    title: "Built Responsibly",
    body: "Developed with privacy, safety, and emotional wellbeing at the center.",
    icon: "shield",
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
  "At home corners",
] as const;

const reactionNotes: Record<(typeof reactionOptions)[number], string> = {
  "I’d talk to Eiva":
    "That points toward a version of Eiva that feels emotionally safe, immediate, and easy to open up to.",
  "I want a desk companion":
    "That reinforces the idea of Eiva as a calm, visible presence woven into everyday life.",
  "The memory idea feels special":
    "The memory direction matters because being remembered can make support feel more personal and human.",
  "I’d share how I’m feeling":
    "That suggests Eiva should feel inviting and low-pressure, especially in moments that are hard to explain.",
};

const placementNotes: Record<(typeof placementOptions)[number], string> = {
  "Work desk":
    "A work-desk placement makes Eiva feel like a steady companion for stressful and distracted parts of the day.",
  "Bedside table":
    "A bedside presence points toward reassurance, winding down, and gentle emotional support at quieter times.",
  "In my bag":
    "That makes Eiva feel portable and grounding, like a familiar emotional anchor you can carry with you.",
  "At home corners":
    "That home placement gives Eiva a softer, ambient role inside everyday routines and comforting spaces.",
};

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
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

function SproutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 19V10m0 0c0-3.2 2.7-5.5 6.5-5.5 0 3.7-2.5 6.5-6.5 6.5Zm0 0c0-3.2-2.7-5.5-6.5-5.5 0 3.7 2.5 6.5 6.5 6.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="m12 4 2.35 4.76 5.26.77-3.8 3.7.9 5.22L12 16.07 7.29 18.45l.9-5.22-3.8-3.7 5.26-.77Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LotusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 7.5c1.4 1.28 2.1 2.74 2.1 4.35 0 2.2-1.4 4.15-2.1 4.9-.7-.75-2.1-2.7-2.1-4.9 0-1.61.7-3.07 2.1-4.35Zm0 9.25c1.68 1.98 3.9 3 6.65 3-1.32-3.63-3.54-5.45-6.65-5.45-3.1 0-5.33 1.82-6.65 5.45 2.75 0 4.98-1.02 6.65-3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M16.8 15.7A7 7 0 0 1 8.3 7.2a7.5 7.5 0 1 0 8.5 8.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M12 4.5 18.5 7v4.95c0 3.9-2.66 6.92-6.5 7.95-3.84-1.03-6.5-4.05-6.5-7.95V7L12 4.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function VolumeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M11 5 6 9H2v6h4l5 4V5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MuteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
      <path
        d="M11 5 6 9H2v6h4l5 4V5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 9l-6 6M17 9l6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8">
      <path
        d="M6.4 12.9c0-3 1.6-5.24 4.16-6.66l.94 1.58c-1.42.87-2.17 2-2.34 3.38h2.9v5.24H6.4V12.9Zm8.64 0c0-3 1.57-5.24 4.13-6.66l.97 1.58c-1.45.87-2.2 2-2.36 3.38h2.91v5.24h-5.65V12.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path
        d="m12 3 1.35 5.65L19 10l-5.65 1.35L12 17l-1.35-5.65L5 10l5.65-1.35Z"
        fill="currentColor"
      />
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

function FeatureIcon({
  kind,
}: {
  kind: (typeof featureCards)[number]["icon"];
}) {
  switch (kind) {
    case "heart":
      return <HeartIcon />;
    case "sprout":
      return <SproutIcon />;
    case "star":
      return <StarIcon />;
    case "lotus":
      return <LotusIcon />;
    case "moon":
      return <MoonIcon />;
    case "shield":
      return <ShieldIcon />;
    default:
      return null;
  }
}

type ButtonLinkProps = {
  href?: string;
  label: string;
  variant?: "primary" | "secondary";
  onClick?: () => void;
};

function ButtonLink({ href, label, variant = "primary", onClick }: ButtonLinkProps) {
  const isPrimary = variant === "primary";

  const innerContent = (
    <span
      className={`inline-flex min-h-12 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1.5 text-xs font-semibold shadow-sm transition duration-300 sm:min-h-14 sm:gap-3 sm:px-7 sm:text-sm lg:w-auto ${
        isPrimary
          ? "bg-[linear-gradient(135deg,#ae87ef,#8d62f4)] text-white hover:brightness-105 hover:shadow-[0_20px_40px_rgba(138,105,211,0.24)]"
          : "border border-white/60 bg-white/40 text-shehealy-ink hover:bg-white/90 backdrop-blur-sm"
      }`.trim()}
    >
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-current sm:h-7 sm:w-7">
        {isPrimary ? <HeartIcon /> : <ArrowIcon />}
      </span>
      {label}
    </span>
  );

  return (
    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="min-w-0 cursor-pointer">
      {href ? (
        <Link href={href} className="block w-full lg:inline-block lg:w-auto">
          {innerContent}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onClick}
          className="w-full text-left bg-transparent border-none p-0 cursor-pointer focus:outline-none"
        >
          {innerContent}
        </button>
      )}
    </motion.div>
  );
}

interface Message {
  id: string;
  sender: "eiva" | "user";
  text: string;
  timestamp: string;
}

const chatScript = [
  {
    sender: "eiva",
    text: "Hi there 👋 I'm Eiva, your supportive companion. How are you feeling today?",
    typingDuration: 1800,
    pauseBefore: 800,
  },
  {
    sender: "user",
    text: "A bit overwhelmed, to be honest. There's just so much on my plate.",
    typingDuration: 1500,
    pauseBefore: 1200,
  },
  {
    sender: "eiva",
    text: "I hear you. It's completely okay to feel that way when things pile up. Take a deep breath. 🤍 Would you like to write down what's bothering you, or just talk through it?",
    typingDuration: 2500,
    pauseBefore: 1200,
  },
  {
    sender: "user",
    text: "I think writing it down might help. I have this huge presentation tomorrow.",
    typingDuration: 1800,
    pauseBefore: 1200,
  },
  {
    sender: "eiva",
    text: "A big presentation explains that heavy pressure. We can break it down, or take a minute to clear your mind. What feels best right now?",
    typingDuration: 2200,
    pauseBefore: 1200,
  },
  {
    sender: "user",
    text: "A quick breathing exercise sounds nice.",
    typingDuration: 1200,
    pauseBefore: 1000,
  },
  {
    sender: "eiva",
    text: "Perfect. Let's do a simple 4-second box breath. Inhale... hold... exhale... I'm right here with you. 🧘‍♀️",
    typingDuration: 2000,
    pauseBefore: 1500,
  },
] as const;

function AnimatedChatSimulator() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [typingSender, setTypingSender] = useState<"eiva" | "user" | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timerId: NodeJS.Timeout;
    let typingTimerId: NodeJS.Timeout;

    const runStep = (index: number) => {
      if (index < chatScript.length) {
        const step = chatScript[index];
        // Wait pauseBefore, then show typing
        timerId = setTimeout(() => {
          setIsTyping(true);
          setTypingSender(step.sender);

          // Show typing for typingDuration, then commit message
          typingTimerId = setTimeout(() => {
            const timeString = new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            const newMsg: Message = {
              id: `${index}-${Date.now()}`,
              sender: step.sender,
              text: step.text,
              timestamp: timeString,
            };
            setMessages((prev) => [...prev, newMsg]);
            setIsTyping(false);
            setTypingSender(null);
            setCurrentIndex(index + 1);
          }, step.typingDuration);
        }, step.pauseBefore);
      } else {
        // Loop finished, wait 6 seconds and reset
        timerId = setTimeout(() => {
          setMessages([]);
          setCurrentIndex(0);
        }, 6000);
      }
    };

    runStep(currentIndex);

    return () => {
      clearTimeout(timerId);
      clearTimeout(typingTimerId);
    };
  }, [currentIndex]);

  useEffect(() => {
    // Auto-scroll the container to the bottom only, without affecting page scroll
    if (containerRef.current) {
      containerRef.current.scrollTo({
        top: containerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, typingSender]);

  return (
    <div className="flex h-[32rem] flex-col justify-between rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.85),rgba(249,244,255,0.8))] p-4 shadow-[0_28px_80px_rgba(157,125,216,0.12)] backdrop-blur-xl sm:h-[36rem] sm:rounded-[2.4rem] sm:p-8">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-shehealy-line pb-4 text-left">
        <div className="relative h-10 w-10 overflow-hidden rounded-full border border-white/60 bg-[#f4eaff]">
          <Image
            src="/images/eiva/eiva.png"
            alt="Eiva profile icon"
            fill
            sizes="2.5rem"
            className="object-contain p-1"
          />
        </div>
        <div>
          <p className="text-base font-semibold text-shehealy-ink flex items-center gap-1.5">
            Eiva
            <SparkleIcon />
          </p>
          <p className="text-xs text-[#8dc887] font-medium flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8dc887] inline-block" />
            Online
          </p>
        </div>
      </div>

      {/* Messages area */}
      <div ref={containerRef} className="flex-1 overflow-y-auto no-scrollbar space-y-4 py-4 pr-1 text-left">
        {messages.map((msg) => {
          const isEiva = msg.sender === "eiva";
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className={`flex w-full ${isEiva ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[85%] rounded-[1.6rem] px-5 py-3.5 shadow-sm text-sm ${
                  isEiva
                    ? "bg-white/90 border border-white/60 text-shehealy-ink rounded-tl-sm"
                    : "bg-[linear-gradient(135deg,#9d77f2,#7b56c0)] text-white rounded-tr-sm shadow-[0_4px_12px_rgba(123,86,192,0.15)]"
                }`}
              >
                <p className="leading-relaxed text-wrap pretty">{msg.text}</p>
                <span
                  className={`block text-[10px] mt-1.5 text-right ${
                    isEiva ? "text-shehealy-muted" : "text-white/75"
                  }`}
                >
                  {msg.timestamp}
                </span>
              </div>
            </motion.div>
          );
        })}

        {/* Typing indicator */}
        {isTyping && typingSender && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex w-full ${typingSender === "eiva" ? "justify-start" : "justify-end"}`}
          >
            <div
              className={`rounded-[1.6rem] px-5 py-3 border border-white/50 shadow-sm flex items-center gap-1.5 ${
                typingSender === "eiva"
                  ? "bg-white/80 rounded-tl-sm text-shehealy-muted"
                  : "bg-[linear-gradient(135deg,#b291ff,#956fe0)] text-white rounded-tr-sm"
              }`}
            >
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                className={`h-2 w-2 rounded-full ${
                  typingSender === "eiva" ? "bg-shehealy-muted/65" : "bg-white/75"
                }`}
              />
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0.15 }}
                className={`h-2 w-2 rounded-full ${
                  typingSender === "eiva" ? "bg-shehealy-muted/65" : "bg-white/75"
                }`}
              />
              <motion.span
                animate={{ y: [0, -4, 0] }}
                transition={{ duration: 0.6, repeat: Infinity, delay: 0.3 }}
                className={`h-2 w-2 rounded-full ${
                  typingSender === "eiva" ? "bg-shehealy-muted/65" : "bg-white/75"
                }`}
              />
            </div>
          </motion.div>
        )}
      </div>

      <div className="border-t border-shehealy-line pt-4">
        <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/eiva-session"
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[linear-gradient(135deg,#ae87ef,#8d62f4)] px-7 text-sm font-semibold text-white shadow-sm transition duration-300 hover:brightness-105 hover:shadow-[0_20px_40px_rgba(138,105,211,0.24)]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
              <HeartIcon />
            </span>
            Try Eiva Today
          </Link>
        </motion.div>
      </div>
    </div>
  );
}

interface WaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCount: number, message: string) => void;
}

function WaitlistModal({ isOpen, onClose, onSuccess }: WaitlistModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Close modal on escape keypress
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleEscape);
      // Prevent scrolling on the page when modal is open
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !city) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/eiva/waitlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          city: city.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
      }

      setName("");
      setEmail("");
      setCity("");
      onSuccess(data.count, `Thank you, ${name}! You've been added to the waitlist.`);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to join waitlist. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />

          {/* Modal box */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-white/60 bg-white/80 p-5 text-left shadow-[0_30px_70px_rgba(40,30,60,0.12)] backdrop-blur-xl sm:rounded-[2.5rem] sm:p-8 md:p-10"
            role="dialog"
            aria-modal="true"
            aria-labelledby="waitlist-title"
          >
            {/* Close Button (Cross icon) */}
            <button
              onClick={onClose}
              type="button"
              className="absolute right-4 top-4 rounded-full p-2 text-shehealy-muted transition duration-200 hover:bg-shehealy-lilac-100 hover:text-shehealy-ink focus:outline-none focus:ring-2 focus:ring-[#ae87ef] sm:right-6 sm:top-6"
              aria-label="Close modal"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Header */}
            <div>
              <h2 id="waitlist-title" className="font-display text-3xl font-semibold tracking-[-0.04em] text-shehealy-ink">
                Join the Waitlist
              </h2>
              <p className="mt-2 text-sm leading-6 text-shehealy-muted">
                Be among the first to try Eiva Physical Product.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-[1.2rem] border border-shehealy-line bg-white/70 px-5 py-4 text-sm text-shehealy-ink placeholder-shehealy-muted/60 focus:border-[#ae87ef] focus:bg-white focus:outline-none transition-all duration-300 shadow-inner"
                />
              </div>

              <div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email"
                  className="w-full rounded-[1.2rem] border border-shehealy-line bg-white/70 px-5 py-4 text-sm text-shehealy-ink placeholder-shehealy-muted/60 focus:border-[#ae87ef] focus:bg-white focus:outline-none transition-all duration-300 shadow-inner"
                />
              </div>

              <div>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Your City of Residence"
                  className="w-full rounded-[1.2rem] border border-shehealy-line bg-white/70 px-5 py-4 text-sm text-shehealy-ink placeholder-shehealy-muted/60 focus:border-[#ae87ef] focus:bg-white focus:outline-none transition-all duration-300 shadow-inner"
                />
              </div>

              {errorMsg && (
                <div className="text-xs font-semibold text-red-500 bg-red-50/50 border border-red-100 rounded-[1.2rem] px-5 py-4 text-left">
                  {errorMsg}
                </div>
              )}

              {/* CTAs */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:flex sm:justify-end">
                <button
                  onClick={onClose}
                  type="button"
                  className="px-6 py-3 text-sm font-semibold rounded-full border border-white/60 bg-white/40 text-shehealy-ink hover:bg-white/95 transition duration-300 min-h-12 focus:outline-none focus:ring-2 focus:ring-[#ae87ef] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold rounded-full bg-[linear-gradient(135deg,#ae87ef,#8d62f4)] text-white hover:brightness-105 transition duration-300 min-h-12 shadow-sm shadow-[#ae87ef]/20 disabled:opacity-75 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#ae87ef] cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Joining...
                    </>
                  ) : (
                    "Join Waitlist"
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function EivaPage() {
  const [selectedReaction, setSelectedReaction] = useState<
    (typeof reactionOptions)[number] | null
  >(null);
  const [selectedPlacement, setSelectedPlacement] = useState<
    (typeof placementOptions)[number] | null
  >(null);
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);
  const [isConceptModalOpen, setIsConceptModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [displayCount, setDisplayCount] = useState(10000);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetch("/api/eiva/waitlist")
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.count === "number") {
          setWaitlistCount(data.count);
        } else {
          setWaitlistCount(0);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch waitlist count:", err);
        setWaitlistCount(0);
      });
  }, []);

  useEffect(() => {
    if (waitlistCount === null) return;
    
    const target = 10000 + waitlistCount;
    const start = 10000;
    
    if (target === start) {
      setDisplayCount(start);
      return;
    }

    const duration = 1200; // 1.2s counting duration
    const startTime = performance.now();
    let animationFrameId: number;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // easeOutExpo
      const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = Math.floor(start + (target - start) * easeProgress);
      
      setDisplayCount(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, [waitlistCount]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const showNotification = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(err => {
        console.log("Autoplay blocked/failed:", err);
      });
    }
  }, []);

  const feedbackSummary = useMemo(() => {
    if (!selectedReaction && !selectedPlacement) {
      return "Choose what resonates with you, and we’ll reflect back the direction you’re helping shape.";
    }

    return [
      selectedReaction ? reactionNotes[selectedReaction] : null,
      selectedPlacement ? placementNotes[selectedPlacement] : null,
    ]
      .filter(Boolean)
      .join(" ");
  }, [selectedPlacement, selectedReaction]);

  return (
    <main className="text-shehealy-ink bg-[linear-gradient(180deg,#fffdfd_0%,#fbf6ff_24%,#f9f3ff_56%,#fffdfd_100%)] min-h-screen">
      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-shehealy-line-soft">
        {/* Glowy background blobs */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_18%,rgba(228,214,255,0.5),transparent_35%),radial-gradient(circle_at_85%_20%,rgba(220,203,255,0.6),transparent_30%),radial-gradient(circle_at_86%_28%,rgba(255,255,255,0.9),transparent_15%),linear-gradient(180deg,#fffefd_0%,#f7efff_52%,#f6efff_100%)]" />
        <motion.div
          animate={{ x: [0, 12, 0], y: [0, -15, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-20 top-24 h-96 w-96 rounded-full bg-[#f6dfff]/40 blur-[80px]"
        />
        <motion.div
          animate={{ x: [0, -18, 0], y: [0, 20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-[-6rem] top-8 h-96 w-96 rounded-full bg-[#dccccf]/45 blur-[90px]"
        />

        <div className="relative mx-auto max-w-7xl px-6 pb-0 pt-2 sm:px-24 lg:px-10 lg:pt-4">
          <PublicSiteHeader
            navLinks={publicMarketingNavLinks}
            currentPath="/eiva"
          />

          <div className="-mt-4 grid min-w-0 items-center gap-2 pb-0 lg:mt-0 lg:min-h-[calc(85vh-7rem)] lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:pt-6 lg:pb-0">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, ease: homepageEase }}
              className="mx-auto flex min-w-0 w-full max-w-xl flex-col items-center pb-4 text-center lg:mx-0 lg:items-start lg:pb-20 lg:text-left"
            >
              <p className="text-sm font-semibold uppercase tracking-[0.34em] text-[#9d77f2] text-wrap balance">
                Introducing Eiva
              </p>
              <h1
                aria-label="Meet Eiva."
                className="mt-6 font-display text-5xl font-semibold leading-[0.95] tracking-[-0.06em] text-shehealy-ink sm:text-6xl lg:text-[5.5rem] text-wrap balance"
              >
                Meet <span className="text-[#9f73ff]">Eiva.</span>
              </h1>
              <p className="mt-4 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-2 text-lg font-medium text-shehealy-muted lg:justify-start">
                <span className="inline-flex items-baseline">
                  <span className="text-[#9f73ff] font-medium text-2xl mr-[1px]">E</span>motionally
                </span>
                <span className="inline-flex items-baseline">
                  <span className="text-[#9f73ff] font-medium text-2xl mr-[1px]">I</span>ntelligent
                </span>
                <span className="inline-flex items-baseline">
                  <span className="text-[#9f73ff] font-medium text-2xl mr-[1px]">V</span>irtual
                </span>
                <span className="inline-flex items-baseline">
                  <span className="text-[#9f73ff] font-medium text-2xl mr-[1px]">A</span>ssistant
                </span>
              </p>
              <p className="mt-6 max-w-lg text-[1.85rem] leading-[1.2] tracking-[-0.04em] text-shehealy-ink sm:text-[2.3rem] text-wrap balance font-display font-medium">
                A companion for the moments you don&apos;t want to carry alone.
              </p>
              <p className="mt-6 max-w-md text-lg leading-8 text-shehealy-muted text-wrap pretty">
                Eiva is a friendly, AI-powered companion designed to listen, understand, and provide support whenever you need a calm and gentle space.
              </p>

              <div className="mt-8 grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:gap-4">
                <ButtonLink
                  href="#chat-widget"
                  label="See Eiva in action"
                  variant="secondary"
                />
                <ButtonLink
                  href="/eiva-session"
                  label="Try Eiva"
                />
              </div>

              <div className="mt-8 flex items-center justify-center gap-3 text-sm font-medium text-shehealy-muted lg:justify-start">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/60 bg-white/60 text-[#9d77f2] shadow-sm backdrop-blur-sm">
                  <ShieldIcon />
                </span>
                Private. Secure. Built with care.
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.95, ease: homepageEase }}
              className="relative flex min-h-[22rem] min-w-0 items-end justify-center self-end sm:min-h-[28rem] lg:min-h-[calc(80vh-7rem)]"
            >
              <div className="absolute inset-0 rounded-[3rem] bg-[radial-gradient(circle_at_center,rgba(218,199,255,0.35),transparent_60%)] blur-3xl" />
              
              <motion.div
                animate={{ y: [0, -12, 0] }}
                transition={{
                  duration: 6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute bottom-0 w-full max-w-none mix-blend-multiply lg:w-[135%] lg:max-w-none lg:translate-x-6"
                style={{ mixBlendMode: 'multiply' }}
              >
                <video
                  ref={videoRef}
                  src="/images/eiva/eiva-hero-video.mp4"
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  className="w-full h-auto object-contain mx-auto mix-blend-multiply"
                  style={{ mixBlendMode: 'multiply' }}
                />
              </motion.div>

              {/* Floating Mute/Unmute toggle button */}
              <button
                onClick={() => setIsMuted(prev => !prev)}
                className="absolute bottom-6 right-6 lg:right-12 z-20 p-3 rounded-full bg-white/70 hover:bg-white/90 border border-white/60 shadow-lg backdrop-blur-md transition-all hover:scale-105 text-[#9d77f2] cursor-pointer"
                aria-label={isMuted ? "Unmute video sound" : "Mute video sound"}
                title={isMuted ? "Unmute sound" : "Mute sound"}
              >
                {isMuted ? <MuteIcon /> : <VolumeIcon />}
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Story section */}
      <SectionReveal
        as="section"
        id="story"
        className="px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-24"
      >
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12">
          <div className="mx-auto max-w-xl text-center lg:mx-0 lg:text-left">
            <p className="text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2] text-wrap balance">
              Some feelings are hard to say aloud
            </p>
            <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-shehealy-ink sm:text-5xl text-wrap balance">
              It&apos;s okay to feel everything.
            </h2>
            <ul className="mx-auto mt-8 max-w-lg space-y-5 text-left lg:mx-0">
              {feelingBullets.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-4 text-lg text-shehealy-muted"
                >
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-shehealy-lilac-100 text-[#a176ff] shadow-sm">
                    <SparkleIcon />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-10 space-y-3 text-xl leading-9 tracking-[-0.02em]">
              <p className="text-[#9c73ff] font-medium">
                Sometimes you don&apos;t need advice.
              </p>
              <p className="text-shehealy-muted font-light">
                Sometimes you just need somewhere to begin.
              </p>
            </div>
          </div>

          <div className="group relative mx-auto w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.78),rgba(247,239,255,0.72))] p-5 text-center shadow-[0_28px_70px_rgba(155,125,212,0.1)] backdrop-blur-md transition duration-500 hover:border-[#eee3ff] sm:rounded-[2.8rem] sm:p-8 sm:text-left">
            <div className="text-[#b58cff] opacity-80">
              <QuoteIcon />
            </div>
            
            <div className="mt-4 grid gap-5 sm:grid-cols-[1.1fr_0.9fr] sm:items-end sm:gap-8">
              <p className="text-2xl leading-[1.5] tracking-[-0.03em] text-shehealy-ink font-display font-medium text-wrap pretty">
                I&apos;m here for the little moments that feel too big to handle.
              </p>
              <div className="relative h-28 w-28 justify-self-center overflow-hidden rounded-3xl border border-white/60 bg-white/40 shadow-sm backdrop-blur-sm transition duration-500 group-hover:scale-105 sm:h-36 sm:w-36 sm:justify-self-end">
                <Image
                  src="/images/eiva/eiva_plant.png"
                  alt="Succulent plant companion representing growth"
                  fill
                  sizes="9rem"
                  className="object-contain p-2"
                />
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Talk to Eiva glimpse showcase */}
      <SectionReveal
        as="section"
        id="chat-widget"
        className="border-y border-shehealy-line-soft bg-[linear-gradient(180deg,transparent_0%,#fdfaff_50%,transparent_100%)] px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-20"
      >
        <div className="mx-auto max-w-6xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2] text-wrap balance">
            Talk to Eiva
          </p>
          <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-shehealy-ink sm:text-5xl text-wrap balance">
            How are you feeling today?
          </h2>
        </div>

        <div className="mx-auto mt-8 grid max-w-6xl gap-4 sm:mt-12 sm:gap-5 lg:grid-cols-[0.24fr_0.52fr_0.24fr] lg:items-stretch">
          <div className="flex h-full flex-col justify-between rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.7),rgba(245,236,255,0.6))] p-5 text-left shadow-[0_24px_55px_rgba(157,125,216,0.08)] backdrop-blur-md">
            <div>
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 overflow-hidden rounded-full border border-white/60 bg-[#f4eaff]">
                  <Image
                    src="/images/eiva/eiva.png"
                    alt="Eiva profile icon"
                    fill
                    sizes="3rem"
                    className="object-contain p-1"
                  />
                </div>
                <div>
                  <p className="text-lg font-semibold text-shehealy-ink">Eiva</p>
                  <p className="text-sm text-[#8dc887] font-medium flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#8dc887] inline-block" />
                    Online
                  </p>
                </div>
              </div>
              <h3 className="mt-8 font-display text-2xl font-semibold leading-snug tracking-[-0.03em] text-shehealy-ink text-wrap balance">
                Always here to listen, whenever you need to talk.
              </h3>
            </div>
            <p className="mt-4 text-sm leading-6 text-shehealy-muted">
              Your conversations are private and secure.
            </p>
          </div>

          <AnimatedChatSimulator />

          <div className="hidden text-left lg:block">
            <div className="ml-4 flex items-center gap-3 text-base text-shehealy-muted h-full pt-8">
              <svg
                viewBox="0 0 120 80"
                aria-hidden="true"
                className="h-20 w-24 text-[#b8a0ef]"
              >
                <path
                  d="M8 15c26 0 39 10 50 27 10 15 17 23 38 26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="m86 66 11 1-6-9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <p className="font-medium">Start a conversation.</p>
                <p className="font-light">I&apos;m listening.</p>
                <div className="mt-4 text-[#df9fc9]">
                  <HeartIcon />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Feature Section */}
      <SectionReveal
        as="section"
        className="px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-24"
      >
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-sm font-semibold uppercase tracking-[0.32em] text-[#9d77f2] text-wrap balance">
            What makes Eiva different?
          </p>
          <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featureCards.map((card, index) => (
              <SectionReveal
                key={card.title}
                delay={0.05 * index}
                className="rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.85),rgba(249,243,255,0.72))] p-6 text-center shadow-[0_16px_40px_rgba(155,125,212,0.06)] transition duration-500 hover:border-[#eee3ff] hover:shadow-[0_20px_50px_rgba(155,125,212,0.14)] sm:rounded-[2.2rem] sm:p-8"
              >
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f2e7ff] text-[#9d77f2] shadow-sm">
                  <FeatureIcon kind={card.icon} />
                </div>
                <h3 className="mt-6 font-display text-2xl font-semibold tracking-[-0.03em] text-shehealy-ink">
                  {card.title}
                </h3>
                <p className="mt-4 text-base leading-7 text-shehealy-muted text-wrap pretty">
                  {card.body}
                </p>
              </SectionReveal>
            ))}
          </div>
        </div>
      </SectionReveal>

      {/* Concept memory section */}
      <SectionReveal
        as="section"
        className="px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-20"
      >
        <div className="mx-auto grid max-w-6xl gap-6 rounded-[2rem] border border-white/60 bg-[linear-gradient(135deg,rgba(232,215,255,0.8),rgba(243,233,255,0.9),rgba(232,216,255,0.85))] px-5 py-8 text-center shadow-[0_28px_80px_rgba(157,125,216,0.12)] backdrop-blur-md transition duration-500 hover:border-[#dfc8ff] sm:rounded-[3.2rem] sm:px-8 sm:py-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-16 lg:py-12 lg:text-left">
          <div className="relative flex min-h-[14rem] h-full items-center justify-center overflow-hidden rounded-[2rem] py-2 sm:min-h-[16rem] sm:rounded-[2.3rem] sm:py-6">
            <div className="absolute left-10 top-10 h-2.5 w-2.5 rounded-full bg-white/80 shadow-[0_0_20px_rgba(255,255,255,0.95)]" />
            <div className="absolute right-16 top-16 h-2 w-2 rounded-full bg-white/75 shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
            <div className="absolute bottom-12 left-20 h-2 w-2 rounded-full bg-white/75 shadow-[0_0_18px_rgba(255,255,255,0.95)]" />
            
            <div className="relative aspect-[2/3] w-full max-w-[14rem] transition duration-500 hover:scale-105 sm:max-w-[24rem]">
              <Image
                src="/images/eiva/eiva_blinking.png"
                alt="Eiva mini avatar"
                fill
                sizes="24rem"
                className="object-contain"
              />
            </div>
          </div>

          <div className="flex h-full flex-col items-center justify-center lg:items-start">
            <div className="text-[#b58cff] opacity-80">
              <QuoteIcon />
            </div>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-[1.1] tracking-[-0.05em] text-shehealy-ink lg:text-5xl text-wrap balance">
              Imagine having a companion who remembers.
            </h2>
            <div className="mt-6 max-w-lg rounded-[1.5rem] border border-white/60 bg-white/80 px-5 py-5 text-lg leading-8 text-shehealy-muted shadow-sm backdrop-blur-sm italic text-wrap pretty sm:mt-8 sm:rounded-[1.8rem] sm:px-7 sm:py-6">
              “I remember yesterday felt difficult. How are you feeling today?”
            </div>
            <div className="mt-8 space-y-2 text-2xl leading-9 tracking-[-0.02em] font-display">
              <p className="text-shehealy-muted font-light">Not because you asked.</p>
              <p className="text-shehealy-ink font-semibold">Because you mattered.</p>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Development & research section */}
      <SectionReveal
        as="section"
        className="px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-20"
      >
        <div className="mx-auto grid max-w-6xl gap-8 rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.85),rgba(249,243,255,0.72))] px-5 py-8 text-center shadow-[0_24px_70px_rgba(157,125,216,0.08)] backdrop-blur-md transition duration-500 hover:border-[#eee3ff] sm:rounded-[3rem] sm:px-8 sm:py-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-16 lg:py-12 lg:text-left">
          <div className="mx-auto max-w-lg lg:mx-0">
            <p className="inline-flex rounded-full bg-[#f0e6ff] px-4 py-2 text-sm font-semibold uppercase tracking-[0.24em] text-[#9d77f2]">
              In Development
            </p>
            <h2 className="mt-6 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-shehealy-ink sm:text-5xl text-wrap balance">
              Built carefully. For people.
            </h2>
            <div className="mt-6 space-y-5 text-lg leading-8 text-shehealy-muted text-wrap pretty">
              <p>
                Physical EIVA companion is currently at an ideation stage being researched and tested by the SheHealy team. We target emotional wellbeing without diagnostic statements.
              </p>
              <p>
                Our goal is to explore how emotionally intelligent AI companions can help people feel more supported, more understood, and less alone in their daily lives.
              </p>
            </div>

            <div className="mt-8 flex justify-center lg:justify-start">
              <button
                type="button"
                onClick={() => setIsConceptModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-wide text-[#8a5f7c] hover:text-shehealy-ink transition-colors duration-200 group cursor-pointer focus:outline-none focus:underline"
              >
                <span>Explore Eiva Concept</span>
                <span className="inline-block transform group-hover:translate-x-1 transition-transform duration-200">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </span>
              </button>
            </div>
          </div>

          <div className="group relative mx-auto h-[16rem] w-full max-w-md overflow-hidden rounded-[2rem] border border-white/60 bg-white/40 shadow-inner transition duration-500 hover:border-[#eee3ff] sm:h-[20rem]">
            <Image
              src="/images/eiva/eiva_notebook.png"
              alt="Eiva journal sketchbook illustration"
              fill
              sizes="(max-width: 768px) 100vw, 28rem"
              className="object-cover group-hover:scale-[1.03] transition duration-700"
            />
          </div>
        </div>
      </SectionReveal>

      {/* Interest form / Co-design & Waitlist section */}
      <SectionReveal
        as="section"
        id="interest"
        className="px-5 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-8 lg:px-10 lg:pb-24"
      >
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.45fr_0.55fr] lg:items-center lg:gap-12">
          <div className="relative mx-auto aspect-[2/3] w-full max-w-[14rem] transition duration-500 hover:scale-105 sm:max-w-[24rem] lg:max-w-[36rem]">
            <Image
              src="/images/eiva/eiva-hug.png"
              alt="Eiva hugging mascot"
              fill
              sizes="(max-width: 768px) 100vw, 36rem"
              className="object-contain"
              priority
            />
          </div>

          <div className="flex h-full flex-col justify-center text-center lg:text-left">
            <div className="mx-auto w-full max-w-2xl lg:mx-0">
              <h2 className="max-w-2xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-[4.5rem] text-wrap balance">
                The future of support may feel a little more personal.
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-8 text-shehealy-muted text-wrap pretty">
                We&apos;re building Eiva thoughtfully, responsibly, and with human wellbeing at the heart of everything we do. Help us shape the product.
              </p>

              <div
                id="share-thoughts"
                className="mt-8 rounded-[2rem] border border-white/60 bg-white/80 p-5 text-left shadow-[0_20px_50px_rgba(157,125,216,0.08)] backdrop-blur-md transition duration-500 hover:border-[#eee3ff] sm:mt-10 sm:rounded-[2.6rem] sm:p-8"
              >
                <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#9d77f2]">
                  Co-Design with us
                </p>

                <div className="mt-6">
                  <p className="text-sm font-semibold text-shehealy-ink">
                    What feels most compelling?
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {reactionOptions.map((option) => {
                      const selected = selectedReaction === option;

                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSelectedReaction(option)}
                          aria-pressed={selected}
                          className={`rounded-full border px-3 py-2.5 text-sm font-semibold transition-all duration-300 sm:px-5 sm:py-3 ${
                            selected
                              ? "border-[#ceb6ff] bg-[#efe3ff] text-[#7b56c0] shadow-sm"
                              : "border-white/60 bg-white/40 text-shehealy-muted hover:bg-white hover:text-shehealy-ink backdrop-blur-sm"
                          }`.trim()}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-8">
                  <p className="text-sm font-semibold text-shehealy-ink">
                    Where does Eiva belong most naturally?
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {placementOptions.map((option) => {
                      const selected = selectedPlacement === option;

                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSelectedPlacement(option)}
                          aria-pressed={selected}
                          className={`rounded-full border px-3 py-2.5 text-sm font-semibold transition-all duration-300 sm:px-5 sm:py-3 ${
                            selected
                              ? "border-[#ceb6ff] bg-[#efe3ff] text-[#7b56c0] shadow-sm"
                              : "border-white/60 bg-white/40 text-shehealy-muted hover:bg-white hover:text-shehealy-ink backdrop-blur-sm"
                          }`.trim()}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-8 rounded-[1.5rem] border border-[#eee3ff] bg-[linear-gradient(180deg,#fffdfd,#f9f1ff)] px-4 py-5 transition-all duration-300 sm:rounded-[1.8rem] sm:px-6 sm:py-6">
                  <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-[#9d77f2]">
                    Your signal
                  </p>
                  <p className="mt-3 text-sm leading-7 text-shehealy-muted text-wrap pretty transition-all duration-300">
                    {feedbackSummary}
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-2 gap-3 lg:flex lg:gap-4">
                  <ButtonLink onClick={() => setIsWaitlistModalOpen(true)} label="Join the Waitlist" />
                  <ButtonLink
                    href="/eiva-session"
                    label="Try Eiva"
                    variant="secondary"
                  />
                </div>

                {/* Real-time Waitlist Counter */}
                <div className="mt-5 flex justify-center lg:justify-start">
                  {waitlistCount === null ? (
                    <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/50 bg-white/30 px-4 py-1.5 text-center text-xs font-medium text-shehealy-muted shadow-sm backdrop-blur-sm animate-pulse">
                      <span className="h-1.5 w-1.5 rounded-full bg-shehealy-muted/40"></span>
                      <span>Loading waitlist count...</span>
                    </div>
                  ) : (
                    <div className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-white/50 bg-white/30 px-4 py-1.5 text-center text-xs font-medium text-shehealy-muted shadow-sm backdrop-blur-sm">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8dc887] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8dc887]"></span>
                      </span>
                      <span>
                        Join <span className="text-shehealy-ink font-semibold">{displayCount.toLocaleString()}</span> others on the waitlist
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      <WaitlistModal
        isOpen={isWaitlistModalOpen}
        onClose={() => setIsWaitlistModalOpen(false)}
        onSuccess={(newCount, message) => {
          setWaitlistCount(newCount);
          showNotification(message);
        }}
      />

      <EivaConceptModal
        isOpen={isConceptModalOpen}
        onClose={() => setIsConceptModalOpen(false)}
        onJoinJourney={() => {
          setIsConceptModalOpen(false);
          setIsWaitlistModalOpen(true);
        }}
      />

      <MinimalFooter />

      {/* Apple-style Premium Notification Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95, x: "-50%" }}
            animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
            exit={{ opacity: 0, y: 20, scale: 0.95, x: "-50%" }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%_-_2rem)] max-w-md min-w-0 items-center gap-3.5 rounded-2xl border border-white/80 bg-white/75 px-4 py-3 shadow-[0_20px_50px_rgba(157,125,216,0.14)] backdrop-blur-xl sm:bottom-8 sm:px-5 sm:py-4"
          >
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#8dc887,#78b871)] text-white shadow-sm shadow-emerald-200">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold tracking-tight text-shehealy-ink">{toast.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
