"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import {
  Heart,
  Calendar,
  MessageSquare,
  Smile,
  BookOpen,
  Sparkles,
  MessageCircle,
  Brain,
  CheckCircle2
} from "lucide-react";

const features = [
  { title: "Mood Tracking", icon: Smile, color: "bg-orange-50 text-orange-500 border-orange-100" },
  { title: "Guided Journaling", icon: BookOpen, color: "bg-purple-50 text-purple-500 border-purple-100" },
  { title: "Self-Care Suggestions", icon: Sparkles, color: "bg-emerald-50 text-emerald-500 border-emerald-100" },
  { title: "Daily Conversations", icon: MessageCircle, color: "bg-blue-50 text-blue-500 border-blue-100" },
  { title: "Emotional Insights", icon: Brain, color: "bg-indigo-50 text-indigo-500 border-indigo-100" },
  { title: "Habit Building", icon: CheckCircle2, color: "bg-rose-50 text-rose-500 border-rose-100" }
];

export function EivaShowcaseSection() {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#fffafc_0%,#f7f1fb_42%,#efe4f5_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32">
      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_16%,rgba(255,240,246,0.9),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(226,206,255,0.62),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.4),rgba(246,238,251,0.24))]" />
        <div className="absolute left-[-7rem] top-16 h-72 w-72 rounded-full bg-shehealy-rose-200/55 blur-3xl" />
        <div className="absolute right-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-lilac-300/50 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.8fr_1.1fr] lg:items-center">
          {/* Left Column: Description & CTAs */}
          <SectionReveal>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Meet EIVA 💜
            </p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              EIVA
            </h2>
            <p className="text-lg font-bold text-shehealy-muted uppercase tracking-wider mt-1">
              Emotionally Intelligent Virtual Assistant
            </p>
            <div className="mt-6 space-y-4 text-base leading-8 text-shehealy-muted">
              <p>
                EIVA is designed to provide emotionally intelligent support whenever you need a moment of reflection, encouragement, or guidance.
              </p>
              <p>
                EIVA stays with you in your tough times non-judgementally, whether you share your feelings or want guidance. It&apos;s an all time emotional companion.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/eiva-session"
                  className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-full bg-shehealy-rose-300 px-6 text-sm font-semibold text-shehealy-rose-text shadow-sm transition hover:bg-shehealy-rose-200"
                >
                  Share your feelings with EIVA
                </Link>
              </motion.div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/eiva-session"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-shehealy-line bg-white/80 px-5 text-xs font-semibold text-shehealy-ink shadow-sm transition hover:bg-white"
                >
                  <Heart size={14} className="text-shehealy-rose-300 fill-current" />
                  Talk to EIVA
                </Link>
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-shehealy-line bg-white/80 px-5 text-xs font-semibold text-shehealy-ink shadow-sm transition hover:bg-white"
                >
                  <Calendar size={14} className="text-shehealy-lilac-500" />
                  Book Appointment
                </Link>
              </div>
            </div>
          </SectionReveal>

          {/* Middle Column: Mascot */}
          <SectionReveal className="flex justify-center">
            <motion.div
              animate={{ y: [0, -12, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="relative w-72 h-72 lg:w-80 lg:h-80"
            >
              <Image
                src="/images/eiva/eiva.png"
                alt="EIVA Virtual Assistant"
                fill
                className="object-contain"
              />
            </motion.div>
          </SectionReveal>

          {/* Right Column: 2x3 Grid of Features */}
          <SectionReveal className="grid grid-cols-2 gap-4">
            {features.map((feat, index) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, scale: 0.94 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.06 }}
                  whileHover={{ y: -4 }}
                  className="flex flex-col items-center justify-center text-center p-5 rounded-[2rem] border border-white/60 bg-white/70 shadow-[0_12px_30px_rgba(114,92,149,0.04)] backdrop-blur-xl transition-all duration-300"
                >
                  <div className={`flex items-center justify-center h-10 w-10 rounded-xl border ${feat.color} mb-3 shadow-sm`}>
                    <Icon size={16} />
                  </div>
                  <span className="font-display text-xs font-bold text-shehealy-ink leading-tight">
                    {feat.title}
                  </span>
                </motion.div>
              );
            })}
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
