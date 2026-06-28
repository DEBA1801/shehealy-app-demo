"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import { MessageCircle, Heart, Users } from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Check In With EIVA",
    description: "Tell EIVA how you're feeling. EIVA listens, feel your emotions and understands you with humanly support. Share how you feel and get instant compassionate support.",
    icon: MessageCircle,
    iconColor: "text-rose-500 bg-rose-50 border-rose-100"
  },
  {
    number: "02",
    title: "Understand Yourself Better",
    description: "Track emotions, identify patterns and receive personalized professional guidance.",
    icon: Heart,
    iconColor: "text-purple-500 bg-purple-50 border-purple-100"
  },
  {
    number: "03",
    title: "Access Human Support",
    description: "Connect with experts whenever deeper support is needed.",
    icon: Users,
    iconColor: "text-emerald-500 bg-emerald-50 border-emerald-100"
  }
];

export function HowItWorksSection() {
  return (
    <SectionReveal
      as="section"
      id="how-it-works"
      className="bg-[linear-gradient(180deg,#fffafc_0%,#f8f1fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            Process
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Your Journey to <span className="whitespace-nowrap"><span className="text-shehealy-rose-text">Emotional</span> Wellbeing</span>
          </h2>
          <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
            Simple steps. Meaningful support.
          </p>
        </div>

        {/* Steps Grid with Connections */}
        <div className="relative grid gap-8 md:grid-cols-3">
          {/* Connecting Line (Desktop) */}
          <div className="hidden md:block absolute top-1/4 left-[10%] right-[10%] h-[2px] border-t-2 border-dashed border-shehealy-line -z-10" />

          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.12 }}
                className="relative flex flex-col items-center text-center p-8 rounded-[2.2rem] border border-white/60 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.05)] backdrop-blur-xl"
              >
                {/* Number Badge */}
                <div className="absolute -top-5 flex h-10 w-10 items-center justify-center rounded-full bg-shehealy-rose-300 font-display text-sm font-bold text-shehealy-rose-text shadow-sm">
                  {step.number}
                </div>

                <div className={`flex items-center justify-center h-14 w-14 rounded-full border ${step.iconColor} mt-4 mb-6 shadow-sm`}>
                  <Icon size={22} />
                </div>

                <h3 className="font-display text-xl font-bold text-shehealy-ink leading-tight">
                  {step.title}
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-shehealy-muted">
                  {step.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-16 flex flex-col md:flex-row items-center justify-between gap-8 p-8 md:p-10 rounded-[2.2rem] border border-shehealy-rose-border bg-shehealy-rose-soft/80 shadow-sm backdrop-blur-xl"
        >
          <div className="flex flex-col md:flex-row items-start gap-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-shehealy-rose-200 text-shehealy-rose-text shadow-sm mt-1">
              <svg className="h-6 w-6 fill-current" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </span>
            <div className="space-y-2 text-left">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-shehealy-ink">
                Tailored Support for Your Unique Journey
              </h3>
              <p className="text-sm leading-relaxed text-shehealy-muted max-w-3xl">
                Every path to mental wellness is unique. Share your story, and we’ll match you with the right therapist or online psychiatrist for your specific needs. Start your journey toward mental and emotional well-being now.
              </p>
            </div>
          </div>
          <Link
            href="/eiva-session"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-shehealy-rose-300 px-8 text-sm font-bold text-shehealy-rose-text shadow-sm transition hover:bg-shehealy-rose-200"
          >
            Start Your Journey
          </Link>
        </motion.div>
      </div>
    </SectionReveal>
  );
}
