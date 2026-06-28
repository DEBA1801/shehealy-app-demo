"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import { HealerRecord } from "@/src/shared/lib/healers";

type ExpertCareSectionProps = {
  healers?: HealerRecord[];
};

export function ExpertCareSection({ healers = [] }: ExpertCareSectionProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);

  const finalHealers = healers;
  const totalItems = finalHealers.length;

  // Triple the array to enable infinite scroll loop ONLY if we have more than 1 healer: [Set A, Set B, Set C]
  const extendedHealers = totalItems > 1 ? [...finalHealers, ...finalHealers, ...finalHealers] : finalHealers;

  // Set initial activeIndex to middle set if looping, or 0 if single healer
  useEffect(() => {
    if (totalItems > 1) {
      setActiveIndex(totalItems);
    } else {
      setActiveIndex(0);
    }
  }, [totalItems]);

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
    if (totalItems <= 1 || isAnimating) return;
    setIsAnimating(true);
    setIsTransitioning(true);
    setActiveIndex((prev) => prev + 1);
    setTimeout(() => setIsAnimating(false), 550);
  };

  const handlePrev = () => {
    if (totalItems <= 1 || isAnimating) return;
    setIsAnimating(true);
    setIsTransitioning(true);
    setActiveIndex((prev) => prev - 1);
    setTimeout(() => setIsAnimating(false), 550);
  };

  // Loop reset when scrolling past boundaries (only if looping is enabled)
  useEffect(() => {
    if (totalItems <= 1) return;
    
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
    if (totalItems <= 1) return;

    if (!isTransitioning) {
      const timer = setTimeout(() => {
        setIsTransitioning(true);
      }, 30);
      return () => clearTimeout(timer);
    }
  }, [isTransitioning, totalItems]);

  // If there are no healers in the database, return null
  if (totalItems === 0) {
    return null;
  }

  // Dimensions
  const cardWidth = isMobile ? 250 : 290;
  const cardGap = isMobile ? 16 : 24;
  
  // Center translation calculation
  const centerOffset = totalItems > 1 
    ? `50vw - ${activeIndex * (cardWidth + cardGap)}px - ${cardWidth / 2}px`
    : `50vw - ${cardWidth / 2}px`;

  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        {/* Header Grid */}
        <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start mb-14">
          <div>
            <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.04em] text-shehealy-ink sm:text-5xl lg:text-6xl text-left">
              <span className="relative inline-block text-shehealy-rose-text after:absolute after:bottom-1 after:left-0 after:h-[6px] after:w-full after:bg-shehealy-rose-100/60 after:-z-10">
                Expert
              </span>{" "}
              care for <br />
              every mind
            </h2>
          </div>

          <div className="flex flex-col gap-6 lg:pl-6 text-left">
            <p className="text-base leading-relaxed text-shehealy-muted sm:text-lg">
              Our licensed psychiatrists and experts provide personalized mental health care and emotional wellness support, offering the professional guidance you need to thrive.
            </p>

            <div className="flex items-center justify-between gap-4 mt-2">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/auth?type=healer"
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-shehealy-rose-text text-white px-6 py-2 text-sm font-semibold transition hover:opacity-90 shadow-sm"
                >
                  Join Our Team &rarr;
                </Link>
              </motion.div>

              {/* Navigation Arrows (Only visible if we have multiple healers) */}
              {totalItems > 1 && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={handlePrev}
                    className="flex items-center justify-center w-11 h-11 rounded-full border border-shehealy-line bg-white hover:bg-shehealy-lilac-50 active:scale-95 transition shadow-sm cursor-pointer text-shehealy-ink"
                    aria-label="Previous experts"
                  >
                    <ChevronLeft size={18} strokeWidth={2.5} />
                  </button>
                  <button
                    onClick={handleNext}
                    className="flex items-center justify-center w-11 h-11 rounded-full border border-shehealy-line bg-white hover:bg-shehealy-lilac-50 active:scale-95 transition shadow-sm cursor-pointer text-shehealy-ink"
                    aria-label="Next experts"
                  >
                    <ChevronRight size={18} strokeWidth={2.5} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Carousel Slider: Full Bleed Container */}
        <div className="relative w-screen left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] overflow-hidden py-6">
          <div
            className={`flex ${isTransitioning ? "transition-transform duration-500 ease-out" : ""}`}
            style={{
              transform: `translate3d(calc(${centerOffset}), 0, 0)`,
              gap: `${cardGap}px`,
              justifyContent: totalItems === 1 ? "center" : "flex-start"
            }}
          >
            {extendedHealers.map((healer, idx) => {
              const isFocused = totalItems > 1 ? idx === activeIndex : true;
              return (
                <div
                  key={`${healer.slug}-${idx}`}
                  onClick={() => {
                    if (totalItems > 1 && !isFocused) {
                      setIsAnimating(true);
                      setIsTransitioning(true);
                      setActiveIndex(idx);
                      setTimeout(() => setIsAnimating(false), 550);
                    }
                  }}
                  className="shrink-0 rounded-[2.2rem] border border-white/60 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.06)] backdrop-blur-xl overflow-hidden relative group aspect-[3/4.2] select-none cursor-pointer transition-all duration-500 ease-out"
                  style={{
                    width: `${cardWidth}px`,
                    opacity: 1,
                    filter: "none",
                    zIndex: isFocused ? 10 : 1,
                  }}
                >
                  {/* Portrait Background */}
                  <div className="absolute inset-0 bg-shehealy-lilac-100">
                    <img
                      src={healer.photoUrl || "/images/experts/dr_neha_mehta.png"}
                      alt={healer.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      draggable={false}
                    />
                    {/* Dark gradient overlay for readable text */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                  </div>

                  {/* Content overlayed at bottom */}
                  <div className="absolute inset-0 p-6 flex flex-col justify-end text-left z-10">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white leading-tight">
                        {healer.name}
                      </h3>
                      <p className="mt-1.5 text-xs font-semibold text-white/80 uppercase tracking-wider">
                        {healer.title || healer.specialization}
                      </p>
                    </div>
                    <div className="mt-5">
                      <Link
                        href={`/healers/${healer.slug}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-full bg-white text-shehealy-ink hover:bg-white/90 active:scale-95 transition px-6 text-xs font-bold shadow-md cursor-pointer"
                        onClick={(e) => {
                          // Prevent triggering the card click activeIndex setter
                          e.stopPropagation();
                        }}
                      >
                        Book Session
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
