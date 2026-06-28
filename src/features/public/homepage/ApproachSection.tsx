"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

interface Approach {
  title: string;
  description: string;
  image: string;
  modalDetails: {
    overview: string;
    benefits: string[];
    whoFor: string;
  };
}

const approaches: Approach[] = [
  {
    title: "Emotional Wellness and Healing",
    description: "Nurturing space and guided techniques to process complex emotions and heal inner wounds.",
    image: "/images/approaches/emotional_healing.jpg",
    modalDetails: {
      overview: "Emotional Wellness and Healing focuses on helping individuals understand, integrate, and release painful or challenging emotions. By cultivating a safe, non-judgmental container, clients learn to navigate feelings of anxiety, sadness, and trauma, transforming emotional wounds into sources of inner strength and self-awareness.",
      benefits: [
        "Restores emotional balance and somatic groundedness.",
        "Teaches constructive expression of difficult emotions.",
        "Builds a compassionate relationship with one's inner child."
      ],
      whoFor: "Anyone dealing with unresolved grief, chronic emotional exhaustion, or seeking a deeper, gentler connection with their feelings."
    }
  },
  {
    title: "Self-Care & Mindfulness",
    description: "Cultivate everyday presence, mindful attention, and gentle habits that support your daily peace.",
    image: "/images/approaches/self_care.jpg",
    modalDetails: {
      overview: "Mindfulness and intentional self-care are the foundation of modern mental health. Through breathing practices, body awareness, and habit reframing, we help you step off the treadmill of constant productivity and reconnect with the present moment, lowering overall nervous system arousal.",
      benefits: [
        "Immediately reduces daily stress and cortisol levels.",
        "Enhances focus, cognitive clarity, and emotional stability.",
        "Encourages realistic, sustainable self-care routines that protect energy."
      ],
      whoFor: "Busy professionals, mothers, or anyone struggling with daily stress, burnout, and sensory overload."
    }
  },
  {
    title: "Guided Reflection",
    description: "Explore structured journaling, prompt exercises, and guided reviews to understand yourself.",
    image: "/images/approaches/guided_reflection.jpg",
    modalDetails: {
      overview: "Guided Reflection channels introspection into a therapeutic tool. Through curated prompts, structured journaling techniques, and therapeutic feedback, clients learn to unpack their internal narratives, identify behavioral triggers, and gain fresh clarity on their life journey.",
      benefits: [
        "Bypasses passive overthinking to uncover actual solutions.",
        "Captures patterns of thought and emotional progress over time.",
        "Improves self-expression and problem-solving capacities."
      ],
      whoFor: "Individuals seeking structure in their self-reflection, journalists, or anyone looking to solve persistent life challenges."
    }
  },
  {
    title: "Relationship Growth",
    description: "Strengthen communication patterns, process attachment needs, and foster deeper intimacy.",
    image: "/images/approaches/relationship_growth.jpg",
    modalDetails: {
      overview: "Healthy relationships are vital to mental well-being. Our relationship growth track focuses on attachment theories and interpersonal dynamics. Whether individually or in couples, clients explore boundaries, communication styles, and repair cycles to establish secure, loving connections.",
      benefits: [
        "Breaks recurring communication loops and misunderstandings.",
        "Builds empathy and capacity to receive and offer vulnerability.",
        "Establishes healthy boundaries and reduces relationship anxiety."
      ],
      whoFor: "Couples looking to renew intimacy, or individuals aiming to heal relationship patterns and codependency."
    }
  },
  {
    title: "AI-Powered Support",
    description: "Compassionate, real-time guidance and coping tools with EIVA, available whenever you need.",
    image: "/images/approaches/ai_support.jpg",
    modalDetails: {
      overview: "EIVA is our state-of-the-art AI emotional companion, designed to provide immediate, safe, and compassionate listening. EIVA uses evidence-based counseling prompts to help you unpack feelings, track triggers, and access quick relaxation techniques anytime, day or night.",
      benefits: [
        "Available 24/7 for immediate, anonymous emotional containment.",
        "Bridges the gap between scheduled professional therapy sessions.",
        "Provides evidence-based self-soothing and breathing exercises."
      ],
      whoFor: "Anyone who needs immediate, high-quality emotional check-ins, late-night venting, or quick anxiety relief."
    }
  },
  {
    title: "Professional Care",
    description: "Work one-on-one with verified expert therapists, counselors, and psychiatrists.",
    image: "/images/approaches/professional_care.jpg",
    modalDetails: {
      overview: "Our roster features highly vetted, compassionate mental health professionals specializing in women's health. We connect you with therapists, psychologists, and psychiatrists who collaborate with you to create personalized treatment plans tailored to your specific needs.",
      benefits: [
        "Safe, confidential therapeutic relationship with verified experts.",
        "Multi-disciplinary care combining talk therapy, somatic guidance, and clinical consultation.",
        "Long-term clinical support for complex mental health diagnoses."
      ],
      whoFor: "Individuals looking for dedicated professional clinical support, personalized therapy, or medical wellness consultation."
    }
  },
  {
    title: "Preventive Wellness",
    description: "Integrative lifestyle guidance, stress prevention, and physical wellness habits.",
    image: "/images/approaches/preventive_wellness.jpg",
    modalDetails: {
      overview: "Preventive Wellness integrates lifestyle choices with emotional health, focusing on preventive practices to maintain mental clarity. We explore sleep hygiene, stress reduction, natural supportive habits, and physical wellness to support a balanced nervous system.",
      benefits: [
        "Enhances physical vitality alongside mental clarity and calm.",
        "Helps prevent the onset of chronic stress, anxiety, and exhaustion.",
        "Employs natural, restorative habits to balance hormones and sleep cycles."
      ],
      whoFor: "Anyone looking to build a proactive health strategy, manage chronic stress, or support their hormonal wellness naturally."
    }
  }
];

export function ApproachSection() {
  const router = useRouter();
  const [activeModalItem, setActiveModalItem] = useState<Approach | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const totalItems = approaches.length;
  // Duplicate array 3 times for infinite scroll: [Set A, Set B, Set C]
  const extendedApproaches = [...approaches, ...approaches, ...approaches];

  const [activeIndex, setActiveIndex] = useState(totalItems); // Start at middle set (index 7)
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);

  // Responsiveness checks
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleNext = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setIsTransitioning(true);
    setActiveIndex((prev) => prev + 1);
    setTimeout(() => setIsAnimating(false), 550);
  };

  const handlePrev = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setIsTransitioning(true);
    setActiveIndex((prev) => prev - 1);
    setTimeout(() => setIsAnimating(false), 550);
  };

  // Loop reset when scrolling past boundaries
  useEffect(() => {
    let resetTimer: NodeJS.Timeout;
    if (activeIndex >= totalItems * 2) {
      resetTimer = setTimeout(() => {
        setIsTransitioning(false);
        setActiveIndex(totalItems);
      }, 500); // Must match transition duration
    } else if (activeIndex < totalItems) {
      resetTimer = setTimeout(() => {
        setIsTransitioning(false);
        setActiveIndex(totalItems * 2 - 1);
      }, 500);
    }
    return () => clearTimeout(resetTimer);
  }, [activeIndex, totalItems]);

  useEffect(() => {
    if (!isTransitioning) {
      const timer = setTimeout(() => {
        setIsTransitioning(true);
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [isTransitioning]);

  // Autoscroll timer
  useEffect(() => {
    if (isHovered || activeModalItem !== null) return;
    const interval = setInterval(() => {
      handleNext();
    }, 3000);
    return () => clearInterval(interval);
  }, [isHovered, activeModalItem, activeIndex, isAnimating]);

  // Dimensions
  const cardWidth = isMobile ? 280 : 340;
  const cardGap = isMobile ? 16 : 24;
  const centerOffset = `50% - ${activeIndex * (cardWidth + cardGap)}px - ${cardWidth / 2}px`;

  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden py-12 lg:py-16 bg-[radial-gradient(circle_at_bottom_right,rgba(253,239,247,0.8),transparent_40%),radial-gradient(circle_at_10%_15%,rgba(247,242,255,0.7),transparent_35%)]"
    >
      {/* Centered Header Content */}
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-10">
        <div className="text-center max-w-3xl mx-auto mb-8">
          <p className="mb-4 text-xs sm:text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            The SheHealy Approach
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.2] tracking-[-0.04em] text-shehealy-ink sm:text-5xl lg:text-6xl">
            Our Healing <span className="text-shehealy-rose-text">Approaches</span>
          </h2>
          <p className="mt-6 text-base leading-relaxed text-shehealy-muted sm:text-lg">
            Professional evidence-based methods tailored to your unique rhythm.
          </p>
        </div>
      </div>

      {/* Full-Width Carousel Container (overflow visible, takes full width of screen) */}
      <div
        className="relative w-full overflow-visible py-4"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Navigation Arrows */}
        <button
          onClick={handlePrev}
          className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#1b2c28] text-white hover:bg-[#253e38] active:scale-95 transition shadow-lg cursor-pointer"
          aria-label="Previous approach"
        >
          <ChevronLeft size={20} strokeWidth={2.5} />
        </button>
        <button
          onClick={handleNext}
          className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#1b2c28] text-white hover:bg-[#253e38] active:scale-95 transition shadow-lg cursor-pointer"
          aria-label="Next approach"
        >
          <ChevronRight size={20} strokeWidth={2.5} />
        </button>

        {/* Cards Track Wrapper - Full Viewport Width overflow-hidden with vertical padding to prevent clipping shadow/scale */}
        <div className="w-full overflow-hidden py-12">
          <div
            className={`flex ${isTransitioning ? "transition-transform duration-500 ease-out" : ""}`}
            style={{
              transform: `translate3d(calc(${centerOffset}), 0, 0)`,
              gap: `${cardGap}px`
            }}
          >
            {extendedApproaches.map((item, idx) => {
              const isFocused = idx === activeIndex;
              return (
                <div
                  key={`${item.title}-${idx}`}
                  onClick={() => {
                    if (isFocused) {
                      setActiveModalItem(item);
                    } else {
                      setIsAnimating(true);
                      setIsTransitioning(true);
                      setActiveIndex(idx);
                      setTimeout(() => setIsAnimating(false), 550);
                    }
                  }}
                  className={`shrink-0 rounded-[2rem] overflow-hidden border bg-white flex flex-col cursor-pointer transition-all duration-500 ease-out select-none`}
                  style={{
                    width: `${cardWidth}px`,
                    borderColor: isFocused ? "var(--color-shehealy-rose-300)" : "rgba(255, 255, 255, 0.5)",
                    boxShadow: isFocused
                      ? "0 20px 50px rgba(239, 191, 217, 0.45), 0 0 0 1px rgba(239, 191, 217, 0.4)"
                      : "0 4px 20px rgba(114, 92, 149, 0.04)",
                    transform: `scale(${isFocused ? 1.02 : 0.94})`,
                    opacity: isFocused ? 1 : 0.35,
                    filter: isFocused ? "blur(0px)" : "blur(3.5px)",
                    zIndex: isFocused ? 10 : 1
                  }}
                >
                  {/* Image Block */}
                  <div className="relative h-[200px] sm:h-[220px] w-full overflow-hidden bg-shehealy-lilac-100">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                      draggable={false}
                    />
                    {/* Soft fade transition gradient */}
                    <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent" />
                  </div>

                  {/* Card Content */}
                  <div className="p-6 sm:p-8 flex flex-col gap-3 text-left bg-white flex-grow">
                    <h3 className="font-display text-lg sm:text-xl font-bold text-shehealy-ink leading-tight">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-shehealy-muted">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Modal Popup */}
      <AnimatePresence>
        {activeModalItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6"
            onClick={() => setActiveModalItem(null)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 15 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="relative bg-white/95 rounded-[2rem] border border-white/60 shadow-[0_30px_70px_rgba(49,41,63,0.22)] overflow-hidden max-w-3xl w-full flex flex-col md:flex-row backdrop-blur-xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                onClick={() => setActiveModalItem(null)}
                className="absolute top-4 right-4 p-2.5 rounded-full bg-white/80 text-shehealy-ink hover:bg-shehealy-rose-100 transition duration-200 cursor-pointer z-20 shadow-sm border border-shehealy-line/5"
              >
                <X size={16} />
              </button>

              {/* Left Column: Image Area */}
              <div className="relative w-full md:w-[42%] h-[180px] md:h-auto overflow-hidden bg-shehealy-lilac-100">
                <img
                  src={activeModalItem.image}
                  alt={activeModalItem.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-shehealy-ink/80 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white md:hidden">
                  <h4 className="text-xl font-display font-bold leading-tight shadow-sm">{activeModalItem.title}</h4>
                </div>
              </div>

              {/* Right Column: Information Content */}
              <div className="w-full md:w-[58%] p-6 sm:p-8 md:p-10 flex flex-col justify-between max-h-[80vh] md:max-h-[520px] overflow-y-auto">
                <div className="space-y-6">
                  <div>
                    <h3 className="hidden md:block font-display text-2xl font-bold text-shehealy-ink leading-tight mb-4">
                      {activeModalItem.title}
                    </h3>
                    <p className="text-sm sm:text-base text-shehealy-muted leading-relaxed">
                      {activeModalItem.modalDetails.overview}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-500 mb-2.5">
                      Key Benefits
                    </h4>
                    <ul className="space-y-2">
                      {activeModalItem.modalDetails.benefits.map((benefit, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-shehealy-muted">
                          <span className="text-shehealy-rose-text shrink-0 text-xs mt-0.5">✦</span>
                          <span className="leading-normal">{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-500 mb-1.5">
                      Who is it for?
                    </h4>
                    <p className="text-xs sm:text-sm text-shehealy-muted leading-relaxed">
                      {activeModalItem.modalDetails.whoFor}
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-shehealy-line flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <span className="text-xs text-shehealy-muted italic">Professional & Evidence-based</span>
                  <button
                    onClick={() => {
                      setActiveModalItem(null);
                      router.push("/eiva-session");
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-shehealy-rose-300 hover:bg-shehealy-rose-200 px-6 py-2.5 text-sm font-bold text-shehealy-rose-text shadow-sm transition duration-200"
                  >
                    Start Your Path
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </SectionReveal>
  );
}
