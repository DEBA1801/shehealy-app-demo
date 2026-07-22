"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useMotionValue, useMotionTemplate } from "framer-motion";
import { useState } from "react";
import {
  PublicSiteHeader,
  publicMarketingNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import { Heart, Lock, Bot, ShieldCheck } from "lucide-react";

const heroContentVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.08,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const },
  },
};

function LeafDivider() {
  return (
    <motion.div
      whileHover={{
        rotate: [0, -8, 8, -4, 4, 0],
        scale: 1.08
      }}
      transition={{ duration: 0.8, ease: "easeInOut" }}
      className="cursor-pointer shrink-0"
    >
      <svg
        viewBox="0 0 24 48"
        fill="currentColor"
        className="h-16 w-10 text-shehealy-rose-text/70"
        aria-hidden="true"
      >
        {/* Vertical stem */}
        <rect x="11.5" y="4" width="1" height="40" rx="0.5" />
        {/* Top leaf */}
        <path d="M12 2c-1.5 1.5-2.5 3.5-2.5 5.5s1 4 2.5 4.5c1.5-0.5 2.5-2.5 2.5-4.5s-1-4-2.5-5.5z" />
        {/* Upper Left leaf */}
        <path d="M11 15c-2-1-4.5-1.5-6.5-0.5s-2.5 3 0 4.5c2.5 1.5 5.5 0.5 6.5-0.5z" />
        {/* Upper Right leaf */}
        <path d="M13 15c2-1 4.5-1.5 6.5-0.5s2.5 3 0 4.5c-2.5 1.5-5.5 0.5-6.5-0.5z" />
        {/* Lower Left leaf */}
        <path d="M11 28c-2-1-4.5-1.5-6.5-0.5s-2.5 3 0 4.5c2.5 1.5 5.5 0.5 6.5-0.5z" />
        {/* Lower Right leaf */}
        <path d="M13 28c2-1 4.5-1.5 6.5-0.5s-2.5 3 0 4.5c-2.5 1.5-5.5 0.5-6.5-0.5z" />
      </svg>
    </motion.div>
  );
}

export function HeroSection() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [isHovered, setIsHovered] = useState(false);

  // Unconditionally call useMotionTemplate at the top level to adhere to the Rules of Hooks
  const mask = useMotionTemplate`radial-gradient(
    840px circle at ${mouseX}px ${mouseY}px,
    rgba(0,0,0,0.6) 0%,
    rgba(0,0,0,0.8) 55%,
    black 95%
  )`;

  function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative overflow-hidden min-h-screen"
    >
      <motion.div
        animate={{ y: [0, -18, 0], x: [0, 10, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-rose-200/60 blur-3xl"
      />
      <motion.div
        animate={{ y: [0, 20, 0], x: [0, -12, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-[-6rem] top-10 h-72 w-72 rounded-full bg-shehealy-lilac-300/60 blur-3xl"
      />
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-14 left-1/3 h-44 w-44 rounded-full bg-shehealy-lilac-200/70 blur-3xl"
      />

      {/* Full Hero Background Image with seamless overlay */}
      <div className="absolute inset-0 w-full h-full z-0 select-none pointer-events-none overflow-hidden">
        <motion.div
          className="absolute inset-0 w-full h-full"
          animate={{ scale: isHovered ? 1.03 : 1 }}
          transition={{ duration: 1.2, ease: [0.25, 1, 0.5, 1] }}
        >
          <Image
            src="/images/hugging_women_cozy_2026_06_26.jpg"
            alt="Supportive hugging women background"
            fill
            priority
            quality={95}
            className="object-cover object-center lg:object-[60%_center]"
          />
        </motion.div>
        {/* Mobile white overlay */}
        <div className="absolute inset-0 bg-[#fffdfd]/84 lg:hidden" />
        {/* Desktop white overlay with dynamic mask to clear it slightly around the mouse pointer */}
        <motion.div
          className="absolute inset-0 hidden lg:block bg-gradient-to-r from-[#fffdfd]/82 via-[#fffdfd]/63 via-[#fffdfd]/18 to-transparent"
          style={{
            WebkitMaskImage: isHovered ? mask : "none",
            maskImage: isHovered ? mask : "none"
          }}
        />
      </div>

      <div className="relative w-full max-w-none flex flex-col px-10 sm:px-24 lg:px-36 xl:px-48 pb-14 pt-2 lg:pt-6">
        <PublicSiteHeader
          navLinks={publicMarketingNavLinks}
        />

        <div className="-mt-4 grid min-w-0 flex-1 items-center gap-12 lg:mt-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-18">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={heroContentVariants}
            className="relative z-20 order-2 flex min-w-0 w-full flex-col items-center text-center lg:order-1 lg:block lg:text-left"
          >
            {/* AI Companion Pill */}
            <motion.div
              variants={heroItemVariants}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/70 bg-white/72 px-3 py-2.5 text-center text-[clamp(0.56rem,2.7vw,0.875rem)] font-normal tracking-normal text-shehealy-rose-text shadow-sm backdrop-blur-md lg:w-auto lg:gap-2.5 lg:px-6 lg:py-3 lg:text-base lg:tracking-wider"
            >
              <Heart className="h-3.5 w-3.5 shrink-0 fill-current text-shehealy-rose-300 lg:h-5 lg:w-5" />
              She is Healing, Mentally, Emotionally and Soulfully
            </motion.div>

            {/* Title */}
            <motion.h1
              variants={heroItemVariants}
              className="mt-6 font-display text-4xl sm:text-5xl lg:text-[3.8rem] font-semibold leading-[1.08] tracking-[-0.04em] text-shehealy-ink"
            >
              The <span className="text-shehealy-rose-text">Emotional</span>{" "}
              support system every woman deserves.
            </motion.h1>

            {/* Description */}
            <motion.p
              variants={heroItemVariants}
              className="mt-6 max-w-[600px] text-xs sm:text-sm leading-5 sm:leading-6 text-shehealy-muted"
            >
              SheHealy is your trusted emotional support ecosystem for every
              stage of a woman&apos;s life. Whether you need someone to listen,
              expert guidance, or professional mental healthcare, we&apos;re here
              to help you feel stronger, calmer, and emotionally healthier.
            </motion.p>

            {/* CTAs */}
            <motion.div
              variants={heroItemVariants}
              className="mt-8 grid w-full grid-cols-2 gap-3 lg:flex lg:w-auto lg:gap-4"
            >
              <motion.div
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                className="min-w-0"
              >
                <Link
                  href="/eiva-session"
                  className="group inline-flex min-h-14 w-full items-center justify-center whitespace-nowrap rounded-full border border-shehealy-line bg-white/82 px-3 text-sm font-semibold text-shehealy-ink shadow-[0_10px_28px_rgba(114,92,149,0.05)] transition duration-300 hover:border-[#ae87ef]/50 hover:bg-white sm:px-6 sm:text-base lg:px-8"
                >
                  Talk to EIVA
                </Link>
              </motion.div>
              <motion.div
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                className="min-w-0"
              >
                <Link
                  href="/healers"
                  className="inline-flex min-h-14 w-full items-center justify-center whitespace-nowrap rounded-full bg-[#ae87ef] px-3 text-sm font-semibold text-white shadow-[0_22px_40px_rgba(174,135,239,0.25)] transition duration-300 hover:bg-[#976ce0] hover:shadow-[0_28px_50px_rgba(174,135,239,0.38)] sm:px-6 sm:text-base lg:px-8"
                >
                  Book a consultation
                </Link>
              </motion.div>
            </motion.div>

            {/* Feature Row */}
            <motion.div
              variants={heroItemVariants}
              className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-4 pb-8 lg:justify-start lg:pb-0"
            >
              {[
                { label: "Women First", icon: Heart },
                { label: "Private & Confidential", icon: Lock },
                { label: "AI Companion", icon: Bot },
                { label: "Expert Support", icon: ShieldCheck },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.label}
                    whileHover={{ y: -2, scale: 1.03 }}
                    className="flex items-center gap-2 cursor-default group"
                  >
                    <motion.span
                      whileHover={{ rotate: [0, 8, -8, 0], scale: 1.15 }}
                      transition={{ type: "spring", stiffness: 300, damping: 12 }}
                      className="flex items-center justify-center text-shehealy-rose-text"
                    >
                      <Icon size={16} />
                    </motion.span>
                    <span className="text-xs font-semibold text-shehealy-ink tracking-wide transition-colors duration-200 group-hover:text-shehealy-rose-text">
                      {item.label}
                    </span>
                  </motion.div>
                );
              })}
            </motion.div>
          </motion.div>

          {/* Right layout spacer to keep text on the left */}
          <div className="order-1 lg:order-2 w-full lg:h-[34rem] h-0 pointer-events-none" />
        </div>

        {/* Statistics Capsule (formerly EmotionalHookSection) */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          className="mt-4 rounded-[2.25rem] md:rounded-full border-[1.5px] border-shehealy-rose-border/40 bg-[#fffdfd]/65 px-6 py-8 md:py-10 md:px-12 shadow-[0_20px_50px_rgba(114,92,149,0.04)] backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-6 md:gap-4 z-10"
        >
          {/* Column 1: The Emotional Load */}
          <motion.div
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
            className="flex-1 text-center max-w-sm cursor-default group"
          >
            <h3 className="font-display text-lg font-semibold text-shehealy-rose-text leading-tight">
              The Emotional Load
            </h3>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-semibold transition-colors duration-300 group-hover:text-shehealy-rose-text">Women report significantly higher stress levels than men and are more likely to rate it as severe (8–10/10).</strong>
            </p>
            <a
              href="https://www.apa.org/news/press/releases/stress/2023/collective-trauma-recovery"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-[0.65rem] font-medium text-shehealy-muted underline decoration-shehealy-rose-border underline-offset-2 transition-colors hover:text-shehealy-rose-text"
            >
              Source: APA, Stress in America 2023
            </a>
          </motion.div>

          {/* Divider 1 */}
          <div className="hidden md:block">
            <LeafDivider />
          </div>
          <div className="md:hidden w-full border-t border-shehealy-rose-border/30 my-2" />

          {/* Column 2: The Support Gap */}
          <motion.div
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
            className="flex-1 text-center max-w-sm cursor-default group"
          >
            <h3 className="font-display text-lg font-semibold text-shehealy-rose-text leading-tight">
              The Support Gap
            </h3>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-semibold transition-colors duration-300 group-hover:text-shehealy-rose-text">Women were more likely than men to say they needed more emotional support — yet most received none.</strong>
            </p>
            <a
              href="https://www.apa.org/news/press/releases/stress/2023/collective-trauma-recovery"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-[0.65rem] font-medium text-shehealy-muted underline decoration-shehealy-rose-border underline-offset-2 transition-colors hover:text-shehealy-rose-text"
            >
              Source: APA, Stress in America 2023
            </a>
          </motion.div>

          {/* Divider 2 */}
          <div className="hidden md:block">
            <LeafDivider />
          </div>
          <div className="md:hidden w-full border-t border-shehealy-rose-border/30 my-2" />

          {/* Column 3: The Burnout Reality */}
          <motion.div
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
            className="flex-1 text-center max-w-sm cursor-default group"
          >
            <h3 className="font-display text-lg font-semibold text-shehealy-rose-text leading-tight">
              The Burnout Reality
            </h3>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-shehealy-muted">
              <strong className="text-shehealy-ink font-semibold transition-colors duration-300 group-hover:text-shehealy-rose-text">Women are significantly more likely to experience burnout and emotional exhaustion than men.</strong>
            </p>
            <a
              href="https://www.apa.org/news/press/releases/stress/2023/collective-trauma-recovery"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-[0.65rem] font-medium text-shehealy-muted underline decoration-shehealy-rose-border underline-offset-2 transition-colors hover:text-shehealy-rose-text"
            >
              Source: APA, Stress in America 2023
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
