"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { 
  X, 
  Heart, 
  Sprout, 
  Sparkles, 
  Users, 
  Home, 
  ShoppingBag, 
  Coffee, 
  Moon, 
  Info
} from "lucide-react";

interface EivaConceptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoinJourney: () => void;
}

type ExpressionType = {
  id: string;
  label: string;
  imageSrc: string;
  tone: string;
  description: string;
};

const EXPRESSIONS: ExpressionType[] = [
  {
    id: "happy",
    label: "Happy",
    imageSrc: "/images/eiva/moods/bright.png",
    tone: "bright",
    description: "Eiva beams with warm pastel energy when celebrating your wins and happy moments.",
  },
  {
    id: "listening",
    label: "Listening",
    imageSrc: "/images/eiva/moods/steady.png",
    tone: "steady",
    description: "Eiva holds space quietly, ready for you to share whatever is on your mind.",
  },
  {
    id: "thinking",
    label: "Thinking",
    imageSrc: "/images/eiva/moods/low.png",
    tone: "low",
    description: "Eiva reflects thoughtfully when analyzing feelings or formulating mindful guidance.",
  },
  {
    id: "encouraging",
    label: "Encouraging",
    imageSrc: "/images/eiva/moods/good.png",
    tone: "good",
    description: "Eiva offers soft support to help you take that gentle next step with confidence.",
  },
  {
    id: "concerned",
    label: "Concerned",
    imageSrc: "/images/eiva/moods/critical.png",
    tone: "critical",
    description: "Eiva holds a safe space for when things feel heavy or difficult.",
  },
  {
    id: "comforting",
    label: "Comforting",
    imageSrc: "/images/eiva/eiva.png",
    tone: "default",
    description: "Eiva wraps you in virtual warmth, letting you know you're not alone.",
  },
  {
    id: "cheering",
    label: "Cheering You On",
    imageSrc: "/images/eiva/eiva_plant.png",
    tone: "bright",
    description: "Eiva stands beside you, cheering for your growth and small everyday milestones.",
  },
];

export default function EivaConceptModal({ isOpen, onClose, onJoinJourney }: EivaConceptModalProps) {
  const [activeExpression, setActiveExpression] = useState<ExpressionType>(EXPRESSIONS[1]); // Default to Listening

  // Close modal on escape key and lock background scrolling
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    if (isOpen) {
      window.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }

    return () => {
      window.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  // Spring transition config for smooth apple-like feel
  const springTransition = { type: "spring" as const, damping: 30, stiffness: 300 };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10 overflow-y-auto">
          {/* Backdrop Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 backdrop-blur-md"
            aria-hidden="true"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 30 }}
            transition={springTransition}
            className="relative z-10 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[32px] border border-white/80 bg-gradient-to-b from-shehealy-lilac-50/98 to-white/98 shadow-[0_32px_80px_rgba(109,87,146,0.16)] backdrop-blur-xl text-left no-scrollbar"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            {/* Top Header/Progress bar (subtle visual indicator of premium app design) */}
            <div className="sticky top-0 z-20 flex items-center justify-between bg-shehealy-lilac-50/90 px-6 py-4 backdrop-blur-md border-b border-shehealy-lilac-100">
              <span className="text-xs font-semibold uppercase tracking-[0.24em] text-[#8a5f7c]">
                EIVA Physical Mascot
              </span>
              
              {/* Close button */}
              <button
                onClick={onClose}
                type="button"
                className="rounded-full p-2 text-shehealy-muted hover:bg-shehealy-lilac-100 hover:text-shehealy-ink transition duration-200 focus:outline-none focus:ring-2 focus:ring-shehealy-lilac-300"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 sm:p-8 md:p-10 space-y-10">
              
              {/* Header section */}
              <div className="text-center sm:text-left space-y-4">
                <div className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full bg-shehealy-lilac-100 text-shehealy-lilac-500 border border-shehealy-lilac-200/50 text-xs font-semibold">
                  <Info className="h-3 w-3" />
                  <span>SheHealy Lab Project</span>
                </div>
                <h1 
                  id="modal-title" 
                  className="font-display text-4xl sm:text-5xl font-bold leading-tight tracking-tight text-shehealy-ink"
                >
                  Meet our Mascot
                </h1>
                <p className="font-sans text-base sm:text-lg leading-relaxed text-shehealy-muted">
                  Eiva Physical Mascot is an experimental emotional companion concept designed to bring warmth, comfort, and mindful support into everyday life.
                </p>
              </div>

              {/* Section 1: What Eiva Represents */}
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold uppercase tracking-wider text-shehealy-ink flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                  What Eiva Represents
                </h2>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Card 1 */}
                  <motion.div 
                    whileHover={{ y: -4, borderColor: "var(--color-shehealy-lilac-300)" }}
                    className="p-5 rounded-2xl bg-white/70 border border-shehealy-line shadow-sm transition-all duration-300"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                        <Heart className="h-5 w-5 fill-shehealy-lilac-500/20" />
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-shehealy-ink text-base">Empathetic Listener</h3>
                        <p className="mt-1 text-sm text-shehealy-muted leading-relaxed">Listens without judgement.</p>
                      </div>
                    </div>
                  </motion.div>

                  {/* Card 2 */}
                  <motion.div 
                    whileHover={{ y: -4, borderColor: "var(--color-shehealy-lilac-300)" }}
                    className="p-5 rounded-2xl bg-white/70 border border-shehealy-line shadow-sm transition-all duration-300"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                        <Sprout className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-shehealy-ink text-base">Calm Presence</h3>
                        <p className="mt-1 text-sm text-shehealy-muted leading-relaxed">Encourages moments of pause and reflection.</p>
                      </div>
                    </div>
                  </motion.div>

                  {/* Card 3 */}
                  <motion.div 
                    whileHover={{ y: -4, borderColor: "var(--color-shehealy-lilac-300)" }}
                    className="p-5 rounded-2xl bg-white/70 border border-shehealy-line shadow-sm transition-all duration-300"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                        <Sparkles className="h-5 w-5 fill-shehealy-lilac-500/10" />
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-shehealy-ink text-base">Positive Nudges</h3>
                        <p className="mt-1 text-sm text-shehealy-muted leading-relaxed">Gentle reminders for wellbeing.</p>
                      </div>
                    </div>
                  </motion.div>

                  {/* Card 4 */}
                  <motion.div 
                    whileHover={{ y: -4, borderColor: "var(--color-shehealy-lilac-300)" }}
                    className="p-5 rounded-2xl bg-white/70 border border-shehealy-line shadow-sm transition-all duration-300"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-shehealy-lilac-100 text-shehealy-lilac-500">
                        <Users className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-shehealy-ink text-base">Always Here</h3>
                        <p className="mt-1 text-sm text-shehealy-muted leading-relaxed">Consistent emotional companionship.</p>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Section 2: How Eiva Might Support Everyday Life */}
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold uppercase tracking-wider text-shehealy-ink flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                  How Eiva Might Support Everyday Life
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "On your desk", icon: Home },
                    { label: "In your bag", icon: ShoppingBag },
                    { label: "By your side", icon: Coffee },
                    { label: "During difficult moments", icon: Moon }
                  ].map((item) => (
                    <motion.div
                      key={item.label}
                      whileHover={{ scale: 1.03, backgroundColor: "#ffffff", borderColor: "var(--color-shehealy-lilac-200)" }}
                      className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-white/50 border border-shehealy-line-soft shadow-sm transition-all duration-300"
                    >
                      <item.icon className="h-6 w-6 mb-2 text-shehealy-lilac-500 filter drop-shadow-sm select-none" />
                      <span className="font-sans text-xs font-semibold text-shehealy-ink">{item.label}</span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Section 3: Eiva's Expressions */}
              <div className="space-y-6">
                <h2 className="font-display text-lg font-bold uppercase tracking-wider text-shehealy-ink flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-shehealy-lilac-500"></span>
                  Eiva&apos;s Expressions
                </h2>

                {/* Interactive Mascot Stage */}
                <div className="flex flex-col md:flex-row items-center gap-6 p-6 rounded-[24px] border border-shehealy-line bg-white/50 shadow-[inset_0_2px_4px_rgba(82,67,112,0.02)]">
                  {/* Left: Interactive Mascot View */}
                  <div className="relative flex-shrink-0 flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-gradient-to-tr from-shehealy-lilac-100 to-shehealy-rose-100/60 shadow-[0_12px_28px_rgba(109,87,146,0.08)] overflow-visible">
                    {/* Glowing halo */}
                    <div className="absolute inset-2 rounded-full blur-[6px] opacity-70 bg-gradient-to-tr from-[#dfcdfd] to-[#efbfd9] animate-pulse" />
                    
                    <motion.div
                      key={activeExpression.id}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", damping: 15 }}
                      className="relative z-10 w-20 h-20 sm:w-24 sm:h-24"
                    >
                      <Image
                        src={activeExpression.imageSrc}
                        alt={`Eiva showing ${activeExpression.label} expression`}
                        fill
                        className="object-contain animate-[float_4s_ease-in-out_infinite]"
                      />
                    </motion.div>
                  </div>

                  {/* Right: Active Description */}
                  <div className="flex-1 text-center md:text-left space-y-1">
                    <span className="inline-flex rounded-full bg-shehealy-lilac-500 px-3 py-0.5 text-xs font-semibold text-white uppercase tracking-wider">
                      {activeExpression.label}
                    </span>
                    <h3 className="font-display font-bold text-[#31293f] text-base mt-2">
                      Expression Showcase
                    </h3>
                    <p className="font-sans text-sm text-shehealy-muted leading-relaxed">
                      {activeExpression.description}
                    </p>
                  </div>
                </div>

                {/* Expressions Selection Chips */}
                <div className="flex flex-wrap justify-center md:justify-start gap-2.5">
                  {EXPRESSIONS.map((expression) => {
                    const isActive = activeExpression.id === expression.id;
                    return (
                      <button
                        key={expression.id}
                        onClick={() => setActiveExpression(expression)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all duration-300 focus:outline-none cursor-pointer ${
                          isActive
                            ? "bg-shehealy-lilac-500 text-white shadow-sm border border-shehealy-lilac-400 scale-105"
                            : "bg-white/60 hover:bg-white text-shehealy-muted hover:text-shehealy-ink border border-shehealy-line hover:border-shehealy-lilac-300"
                        }`}
                      >
                        <span className="relative w-4 h-4 rounded-full overflow-hidden bg-white shrink-0 border border-black/5">
                          <Image
                            src={expression.imageSrc}
                            alt=""
                            fill
                            className="object-contain"
                          />
                        </span>
                        {expression.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 4: Highlighted Callout Card */}
              <motion.div 
                whileHover={{ scale: 1.01 }}
                className="p-6 sm:p-8 rounded-[24px] bg-gradient-to-r from-shehealy-lilac-100/70 to-shehealy-rose-100/70 border border-shehealy-rose-200/60 text-center space-y-2 relative overflow-hidden"
              >
                <div className="absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-shehealy-lilac-200/20 blur-xl" />
                <p className="font-display text-xl sm:text-2xl font-semibold leading-relaxed tracking-tight text-shehealy-ink">
                  &ldquo;Eiva is not just a mascot. <br className="hidden sm:inline" />
                  Eiva is a feeling of being truly understood.&rdquo;
                </p>
              </motion.div>

              {/* Section 5: Disclaimer Card */}
              <div className="p-5 rounded-2xl bg-white/30 border border-shehealy-line-soft text-shehealy-muted space-y-2.5">
                <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#8a5f7c]">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  Physical Mascot Disclaimer
                </div>
                <p className="font-sans text-xs leading-relaxed text-justify">
                  The Eiva Physical Mascot is currently an experimental concept under research and testing by the SheHealy team. The Eiva chatbot is fully operational.
                </p>
                <p className="font-sans text-xs leading-relaxed text-justify">
                  The physical mascot is not a medical device, therapist, or diagnostic tool. Any future product would be designed to complement emotional wellbeing practices and professional care—not replace them.
                </p>
              </div>
            </div>

            {/* Footer section */}
            <div className="sticky bottom-0 z-20 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/95 border-t border-shehealy-line-soft px-6 py-5 sm:px-8 backdrop-blur-md">
              <span className="text-xs text-shehealy-muted/80 text-center sm:text-left">
                Like what we are building? Join the waitlist.
              </span>
              
              <button
                onClick={onJoinJourney}
                className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#ae87ef,#8d62f4)] text-white hover:brightness-105 active:scale-[0.98] px-6 text-sm font-semibold shadow-md hover:shadow-[0_20px_40px_rgba(138,105,211,0.2)] transition-all duration-300 cursor-pointer"
              >
                <Heart className="h-4 w-4 fill-white mr-1" />
                Join the Journey
              </button>
            </div>

            {/* Add animation float keyframe inline since we want it styled cleanly without adding global classes */}
            <style jsx global>{`
              @keyframes float {
                0%, 100% {
                  transform: translateY(0) scale(1);
                }
                50% {
                  transform: translateY(-4px) scale(1.02);
                }
              }
            `}</style>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
