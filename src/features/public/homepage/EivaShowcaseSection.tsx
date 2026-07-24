"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useReducedMotion, useMotionValue, useTransform, useAnimationFrame } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import {
  Smile,
  BookOpen,
  Sparkles,
  MessageCircle,
  Brain,
  CheckCircle2,
  CalendarHeart
} from "lucide-react";

const features = [
  { title: "Mood Tracking", icon: Smile, color: "bg-orange-50 text-orange-500 border-orange-100" },
  { title: "Guided Journaling", icon: BookOpen, color: "bg-purple-50 text-purple-500 border-purple-100" },
  { title: "Self-Care Suggestions", icon: Sparkles, color: "bg-emerald-50 text-emerald-500 border-emerald-100" },
  { title: "Daily Conversations", icon: MessageCircle, color: "bg-blue-50 text-blue-500 border-blue-100" },
  { title: "Emotional Insights", icon: Brain, color: "bg-indigo-50 text-indigo-500 border-indigo-100" },
  { title: "Habit Building", icon: CheckCircle2, color: "bg-rose-50 text-rose-500 border-rose-100" },
  { title: "Hormone Tracking", icon: CalendarHeart, color: "bg-pink-50 text-pink-500 border-pink-100" }
];

interface OrbitBadgeProps {
  feat: typeof features[number];
  index: number;
  total: number;
  rotation: any;
  dimensions: { rx: number; ry: number };
}

function OrbitBadge({
  feat,
  index,
  total,
  rotation,
  dimensions
}: OrbitBadgeProps) {
  const Icon = feat.icon;

  const angleOffset = (index * 2 * Math.PI) / total;

  // Derive layout properties directly from the rotation motion value.
  // This updates the DOM styles directly without causing any React component re-renders.
  const transform = useTransform(rotation, (r: number) => {
    const itemAngle = r + angleOffset;
    const x = dimensions.rx * Math.cos(itemAngle);
    const y = dimensions.ry * Math.sin(itemAngle);
    const depth = Math.sin(itemAngle); // -1 is back, 1 is front
    const scale = 0.8 + 0.25 * (depth + 1) / 2; // scale in [0.8, 1.05]
    return `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${scale})`;
  });

  const opacity = useTransform(rotation, (r: number) => {
    const itemAngle = r + angleOffset;
    const depth = Math.sin(itemAngle);
    return 0.45 + 0.55 * (depth + 1) / 2; // opacity in [0.45, 1.0]
  });

  const zIndex = useTransform(rotation, (r: number) => {
    const itemAngle = r + angleOffset;
    const depth = Math.sin(itemAngle);
    return depth >= 0 ? 30 : 10;
  });

  const filter = useTransform(rotation, (r: number) => {
    // Disable heavy depth blur filter on mobile (rx < 150) to optimize GPU repaints
    if (dimensions.rx < 150) return "none";
    const itemAngle = r + angleOffset;
    const depth = Math.sin(itemAngle);
    const blurVal = depth < 0 ? Math.abs(depth) * 1.5 : 0;
    return blurVal > 0.25 ? `blur(${blurVal}px)` : "none";
  });

  return (
    <motion.div
      style={{
        transform,
        zIndex,
        opacity,
        filter,
      }}
      className="absolute left-1/2 top-1/2 flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-[0_8px_30px_rgba(114,92,149,0.06)] backdrop-blur-md transition-all duration-300 pointer-events-auto cursor-default hover:border-shehealy-lilac-200 hover:bg-white hover:shadow-[0_12px_35px_rgba(114,92,149,0.12)] select-none whitespace-nowrap min-w-[130px] sm:min-w-[170px]"
    >
      <div className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border ${feat.color} shadow-sm flex-shrink-0`}>
        <Icon size={13} className="sm:w-4 sm:h-4" />
      </div>
      <span className="font-display text-[9px] sm:text-xs font-bold text-shehealy-ink leading-tight pr-1">
        {feat.title}
      </span>
    </motion.div>
  );
}

export function EivaShowcaseSection() {
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [dimensions, setDimensions] = useState({ rx: 220, ry: 60 });
  const [isMounted, setIsMounted] = useState(false);

  // Use a Framer Motion value for tracking rotation.
  // This allows us to animate coordinates without triggering React re-renders.
  const rotation = useMotionValue(0);

  // Handle responsive dimensions for the 3D orbit radius (only used for desktop/tablet transitions)
  useEffect(() => {
    setIsMounted(true);
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 640) {
        const rx = Math.max(105, Math.min(135, (width - 130) / 2));
        setDimensions({ rx, ry: 45 });
      } else if (width < 1024) {
        setDimensions({ rx: 160, ry: 45 });
      } else {
        setDimensions({ rx: 220, ry: 60 });
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Framer Motion's optimized frame loop that updates the MotionValue directly.
  // This callback executes inside requestAnimationFrame and does NOT trigger React renders.
  useAnimationFrame((time, delta) => {
    // Disable JS animation updates entirely on mobile/tablet screens (< 1024px) for 0% CPU consumption
    if (typeof window === "undefined" || window.innerWidth < 1024) return;
    if (isHovered || shouldReduceMotion) return;
    const current = rotation.get();
    // 0.00012 radians per ms (~52 seconds for a complete loop)
    rotation.set((current + delta * 0.00012) % (2 * Math.PI));
  });

  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#fffafc_0%,#f7f1fb_42%,#efe4f5_100%)] px-6 pt-36 pb-36 sm:px-8 sm:pt-44 sm:pb-44 lg:px-10 lg:pt-52 lg:pb-52">
      {/* Top Curved Borders */}
      <div className="absolute top-0 left-0 right-0 w-full overflow-hidden leading-[0] z-10 pointer-events-none">
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="relative block w-full h-[50px] sm:h-[80px] lg:h-[110px]"
        >
          {/* Peeking Background Curve (Slightly darker Lilac Brand color) */}
          <path
            d="M0,0 Q780,100 1440,0 Z"
            className="fill-[#e2d6ed]"
          />
          {/* Foreground Curve (Flows seamlessly from preceding section background) */}
          <path
            d="M0,0 Q680,75 1440,0 Z"
            className="fill-[#f4edf9]"
          />
        </svg>
      </div>

      {/* Bottom Curved Borders */}
      <div className="absolute bottom-0 left-0 right-0 w-full overflow-hidden leading-[0] z-10 pointer-events-none">
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="relative block w-full h-[50px] sm:h-[80px] lg:h-[110px]"
        >
          {/* Peeking Background Curve (Slightly darker Rose/Peach color) */}
          <path
            d="M0,120 Q400,110 800,55 T1440,15 L1440,120 L0,120 Z"
            className="fill-[#f5dfeb]"
          />
          {/* Foreground Curve (Flows seamlessly from following section background) */}
          <path
            d="M0,120 Q450,120 850,70 T1440,35 L1440,120 L0,120 Z"
            className="fill-[#fffafc]"
          />
        </svg>
      </div>

      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_16%,rgba(255,240,246,0.9),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(226,206,255,0.62),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.4),rgba(246,238,251,0.24))]" />
        <div className="absolute left-[-7rem] top-16 h-72 w-72 rounded-full bg-shehealy-rose-200/55 blur-3xl" />
        <div className="absolute right-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-lilac-300/50 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        <div className="grid gap-16 lg:grid-cols-2 lg:items-center">
          {/* Left Column: Description & CTAs */}
          <SectionReveal>
            <span className="inline-block px-4 py-1.5 mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-shehealy-lilac-500 bg-shehealy-lilac-50/80 border border-shehealy-lilac-100/50 rounded-full shadow-[0_2px_10px_rgba(174,135,239,0.04)]">
              Meet EIVA 💜
            </span>
            <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Empathetic Support, <span className="relative inline-block text-shehealy-rose-text after:absolute after:bottom-1 after:left-0 after:h-[6px] after:w-full after:bg-shehealy-rose-100/60 after:-z-10">Anytime</span> You Need
            </h2>
            <p className="text-xs sm:text-sm font-bold text-shehealy-muted uppercase tracking-[0.18em] mt-4">
              Emotionally Intelligent Virtual Assistant
            </p>
            <div className="mt-6 space-y-4 text-base leading-8 text-shehealy-muted">
              <p>
                EIVA, your Emotionally Intelligent Virtual Assistant, is designed to provide support whenever you need a moment of reflection, encouragement, or guidance.
              </p>
              <p>
                EIVA stays with you in your tough times non- Judgementally, whether You share your feelings or want guidance. It’s an all time emotional companion.
              </p>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-4">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <Link
                  href="/eiva-session"
                  className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-full bg-shehealy-lilac-500 px-6 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_20px_rgba(174,135,239,0.45)]"
                >
                  Try EIVA
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <Link
                  href="/eiva"
                  className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center rounded-full border border-shehealy-line bg-white/90 px-6 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white hover:border-shehealy-lilac-200"
                >
                  Learn More
                </Link>
              </motion.div>
            </div>
          </SectionReveal>

          {/* Right Column: Mascot & Features Showcase */}
          <SectionReveal className="relative flex items-center justify-center overflow-visible py-10 lg:py-0">
            
            {/* Mobile/Tablet Layout: Clean static layout with larger mascot and a grid below */}
            <div className="flex lg:hidden flex-col items-center w-full max-w-lg mx-auto">
              <style>{`
                @keyframes float-mascot {
                  0%, 100% { transform: translateY(0); }
                  50% { transform: translateY(-8px); }
                }
                .animate-float-mascot {
                  animation: float-mascot 4s ease-in-out infinite;
                }
              `}</style>
              
              {/* Mascot */}
              <div className="relative w-64 h-64 sm:w-80 sm:h-80 mb-10 select-none pointer-events-none">
                {/* Glow overlay */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-shehealy-lilac-200/20 blur-3xl pointer-events-none z-0" />
                
                {/* Mascot Image with hardware-accelerated CSS float */}
                <div className="relative w-full h-full animate-float-mascot z-10 flex items-center justify-center">
                  <Image
                    src="/images/eiva/eiva.png"
                    alt="EIVA Virtual Assistant"
                    fill
                    className="object-contain filter drop-shadow-[0_20px_40px_rgba(174,135,239,0.18)]"
                    priority
                  />
                </div>
              </div>

              {/* Grid of features */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full px-2">
                {features.map((feat, index) => {
                  const Icon = feat.icon;
                  // On mobile/tablet, align last feature nicely centered
                  const isLast = index === features.length - 1;
                  return (
                    <motion.div
                      key={feat.title}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.35, delay: index * 0.05 }}
                      whileTap={{ scale: 0.97 }}
                      className={`flex items-center gap-3 rounded-2xl border border-white/90 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-md transition-all duration-300 ${
                        isLast
                          ? "col-span-2 sm:col-span-3 justify-center mx-auto w-full max-w-[200px]"
                          : ""
                      }`}
                    >
                      <div className={`flex h-7 w-7 items-center justify-center rounded-full border ${feat.color} shadow-sm flex-shrink-0`}>
                        <Icon size={13} />
                      </div>
                      <span className="font-display text-xs font-bold text-shehealy-ink leading-tight pr-1">
                        {feat.title}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Desktop Layout: 3D Orbit Showcase */}
            <div
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              className="hidden lg:flex relative w-full h-[640px] pointer-events-none select-none items-center justify-center overflow-visible"
            >
              {/* Glow overlay behind mascot */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[580px] h-[580px] rounded-full bg-shehealy-lilac-200/20 blur-3xl pointer-events-none z-0" />

              {/* Levitating Mascot */}
              <motion.div
                animate={shouldReduceMotion ? { y: 0 } : { y: [0, -12, 0] }}
                transition={shouldReduceMotion ? undefined : { duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="relative z-20 pointer-events-none flex items-center justify-center"
              >
                <div className="relative w-[600px] h-[600px] transition-transform duration-500 hover:scale-105">
                  <Image
                    src="/images/eiva/eiva.png"
                    alt="EIVA Virtual Assistant"
                    fill
                    className="object-contain filter drop-shadow-[0_20px_40px_rgba(174,135,239,0.18)]"
                    priority
                  />
                </div>
              </motion.div>

              {/* 3D Orbiting Text Badges */}
              {isMounted && features.map((feat, index) => (
                <OrbitBadge
                  key={feat.title}
                  feat={feat}
                  index={index}
                  total={features.length}
                  rotation={rotation}
                  dimensions={dimensions}
                />
              ))}
            </div>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
