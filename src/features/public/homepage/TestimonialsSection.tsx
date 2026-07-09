"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const testimonials = [
  {
    quote: "I was struggling with severe anxiety and self-doubt after my career transition. The therapy sessions helped me understand my triggers and learn mindfulness techniques. Today, I feel much more grounded and in control of my life.",
    name: "Aisha Iyer",
    city: "Mumbai",
    avatar: "/images/testimonials/aisha-iyer-generated.png"
  },
  {
    quote: "After years of putting my family's needs before mine, I was facing severe emotional burnout and depression. Speaking with my therapist at SheHealy was the first time I felt truly heard. It has completely changed how I prioritize my mental well-being.",
    name: "Priya Nair",
    city: "Chennai",
    avatar: "/images/testimonials/priya-nair-generated.png"
  },
  {
    quote: "I used to spiral into overthinking and panic attacks whenever work stress piled up. The guided reflection exercises and professional counseling gave me practical tools to manage my stress levels before they became overwhelming.",
    name: "Divya Sen",
    city: "New Delhi",
    avatar: "/images/testimonials/divya-sen-generated.png"
  }
];

export function TestimonialsSection() {
  const [isMobile, setIsMobile] = useState(false);
  const [activeIndex, setActiveIndex] = useState(testimonials.length); // Start at middle set (index 3)
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);

  const totalItems = testimonials.length;
  // Triple the array for infinite scroll loop: [Set A, Set B, Set C]
  const extendedTestimonials = [...testimonials, ...testimonials, ...testimonials];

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

  // Dimensions
  const cardWidth = isMobile ? 290 : 420;
  const cardGap = isMobile ? 16 : 24;
  const centerOffset = `50% - ${activeIndex * (cardWidth + cardGap)}px - ${cardWidth / 2}px`;

  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-20 sm:px-8 lg:px-10 lg:py-28 bg-[radial-gradient(circle_at_bottom_right,rgba(253,239,247,0.4),transparent_30%)]"
    >
      <div className="mx-auto max-w-7xl">
        {/* Top 2-Column Grid */}
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start mb-14">
          <div>
            <p className="mb-4 text-xs sm:text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Healing Stories
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.04em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Real women. <br />
              Real{" "}
              <span className="relative inline-block text-shehealy-rose-text after:absolute after:bottom-1 after:left-0 after:h-[6px] after:w-full after:bg-shehealy-rose-100/60 after:-z-10">
                journeys.
              </span>
            </h2>
            <p className="mt-6 text-base leading-relaxed text-shehealy-muted sm:text-lg max-w-md">
              Stories of women who chose to prioritize themselves
            </p>
          </div>

          {/* Right Column: Three value pillars checklist */}
          <div className="space-y-6 lg:pl-6">
            <div className="flex items-start gap-3">
              <Check className="h-5 w-5 text-shehealy-ink shrink-0 mt-1" />
              <div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-shehealy-ink">
                  Bespoke Healing Journeys
                </h3>
                <p className="text-sm text-shehealy-muted leading-relaxed mt-1">
                  We move beyond generic "mental health tips" to provide hybrid, personalized therapy tailored to your high-performance lifestyle.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Check className="h-5 w-5 text-shehealy-ink shrink-0 mt-1" />
              <div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-shehealy-ink">
                  Total Confidentiality & Ease
                </h3>
                <p className="text-sm text-shehealy-muted leading-relaxed mt-1">
                  A seamless, high-touch experience designed for privacy, ensuring your path to mental health is discreet and frictionless.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Check className="h-5 w-5 text-shehealy-ink shrink-0 mt-1" />
              <div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-shehealy-ink">
                  Care That Grows With You
                </h3>
                <p className="text-sm text-shehealy-muted leading-relaxed mt-1">
                  We prioritise your growth by ensuring our psychiatric care and counselling are easy to access.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Carousel inside SheHealy Brand Gradient Container */}
        <div className="relative w-full rounded-[2.5rem] bg-gradient-to-br from-shehealy-lilac-200/70 to-shehealy-rose-200/70 border border-shehealy-rose-border/80 overflow-hidden py-12 md:py-16 px-4 md:px-8 mt-12 shadow-[0_20px_50px_rgba(114,92,149,0.03)]">
          {/* Navigation Arrows */}
          <button
            onClick={handlePrev}
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-shehealy-ink text-white hover:opacity-90 active:scale-95 transition shadow-md cursor-pointer"
            aria-label="Previous testimonial"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <button
            onClick={handleNext}
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-shehealy-ink text-white hover:opacity-90 active:scale-95 transition shadow-md cursor-pointer"
            aria-label="Next testimonial"
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </button>

          {/* Testimonial Cards Track */}
          <div className="w-full overflow-hidden py-4">
            <div
              className={`flex ${isTransitioning ? "transition-transform duration-500 ease-out" : ""}`}
              style={{
                transform: `translate3d(calc(${centerOffset}), 0, 0)`,
                gap: `${cardGap}px`
              }}
            >
              {extendedTestimonials.map((item, idx) => {
                const isFocused = idx === activeIndex;
                return (
                  <div
                    key={`${item.name}-${idx}`}
                    onClick={() => {
                      if (!isFocused) {
                        setIsAnimating(true);
                        setIsTransitioning(true);
                        setActiveIndex(idx);
                        setTimeout(() => setIsAnimating(false), 550);
                      }
                    }}
                    className="shrink-0 rounded-[2rem] border bg-white flex flex-col p-8 sm:p-10 select-none cursor-pointer transition-all duration-500 ease-out text-left"
                    style={{
                      width: `${cardWidth}px`,
                      borderColor: isFocused ? "var(--color-shehealy-rose-300)" : "rgba(255, 255, 255, 0.5)",
                      boxShadow: isFocused
                        ? "0 20px 40px rgba(114,92,149,0.08), 0 0 0 1px rgba(239,191,217,0.3)"
                        : "0 4px 20px rgba(114,92,149,0.02)",
                      transform: `scale(${isFocused ? 1.02 : 0.94})`,
                      opacity: isFocused ? 1 : 0.25,
                      filter: isFocused ? "blur(0px)" : "blur(3px)",
                      zIndex: isFocused ? 10 : 1
                    }}
                  >
                    {/* Testimonial Quote */}
                    <p className="font-sans text-sm sm:text-base leading-relaxed text-shehealy-ink italic flex-grow">
                      “{item.quote}”
                    </p>

                    {/* Divider */}
                    <div className="my-6 border-t border-shehealy-line/60" />

                    {/* Author info */}
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-white bg-shehealy-rose-50 shadow-[0_8px_18px_rgba(114,92,149,0.12)] ring-1 ring-shehealy-rose-border/80">
                        <Image
                          src={item.avatar}
                          alt={`${item.name} portrait`}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-shehealy-ink text-sm sm:text-base">
                          {item.name}
                        </p>
                        <p className="text-xs text-shehealy-muted mt-1">
                          {item.city}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
