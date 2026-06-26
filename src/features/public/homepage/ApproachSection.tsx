"use client";

import { motion } from "framer-motion";
import {
  Heart,
  Smile,
  BookOpen,
  Users,
  Cpu,
  Shield,
  Sparkles
} from "lucide-react";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const approaches = [
  {
    title: "Emotional Wellness and Healing",
    icon: Heart,
    color: "from-pink-500/10 to-rose-500/5",
    iconColor: "text-rose-500"
  },
  {
    title: "Self-Care & Mindfulness",
    icon: Smile,
    color: "from-purple-500/10 to-indigo-500/5",
    iconColor: "text-purple-500"
  },
  {
    title: "Guided Reflection",
    icon: BookOpen,
    color: "from-blue-500/10 to-teal-500/5",
    iconColor: "text-blue-500"
  },
  {
    title: "Relationship Growth",
    icon: Users,
    color: "from-emerald-500/10 to-teal-500/5",
    iconColor: "text-emerald-500"
  },
  {
    title: "AI-Powered Support",
    icon: Cpu,
    color: "from-violet-500/10 to-fuchsia-500/5",
    iconColor: "text-violet-500"
  },
  {
    title: "Professional Care",
    icon: Shield,
    color: "from-amber-500/10 to-orange-500/5",
    iconColor: "text-amber-500"
  },
  {
    title: "Preventive Wellness",
    icon: Sparkles,
    color: "from-teal-500/10 to-green-500/5",
    iconColor: "text-teal-500"
  }
];

export function ApproachSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            Our Approach
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Science-backed. Human-centered. Built with empathy.
          </h2>
          <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
            Our healing approaches are designed to support your mind, body and emotions.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-6 justify-center">
          {approaches.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.07 }}
                whileHover={{ y: -8, scale: 1.02 }}
                className={`flex flex-col items-center text-center p-6 rounded-[2rem] border border-white/60 bg-white/70 shadow-[0_14px_40px_rgba(114,92,149,0.06)] backdrop-blur-md transition-all duration-300`}
              >
                <div className={`flex items-center justify-center h-14 w-14 rounded-2xl bg-gradient-to-br ${item.color} ${item.iconColor} mb-4 shadow-sm`}>
                  <Icon size={24} strokeWidth={2} />
                </div>
                <h3 className="font-display text-sm font-semibold leading-snug text-shehealy-ink">
                  {item.title}
                </h3>
              </motion.div>
            );
          })}
        </div>
      </div>
    </SectionReveal>
  );
}
