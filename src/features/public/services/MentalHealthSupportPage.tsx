'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';


import {
  PublicSiteHeader,
  MinimalFooter,
  publicMarketingNavLinks,
} from '@/src/features/public/homepage';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

const heroContentVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.8,
      staggerChildren: 0.15,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
};

const cardContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
  },
  hover: {
    y: -8,
    transition: { duration: 0.3, ease: 'easeInOut' as const },
  },
};

const iconVariants = {
  hover: { scale: 1.15, rotate: 6, transition: { type: 'spring' as const, stiffness: 400, damping: 10 } },
};

type SubService = {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  isCrisis?: boolean;
};

export function MentalHealthSupportPage() {
  const subServices: SubService[] = [
    {
      id: 'checkup',
      title: 'Mental Health Check-up & Hormone Tracking',
      description:
        'A gentle, proactive check-in for your emotional and hormonal well-being. Track patterns across your cycle, mood, energy, sleep, and stress with guided, judgment-free tools.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: 'counseling',
      title: 'One-to-One Counseling',
      description:
        'Private and secure video or audio sessions with verified, female-focused therapists who listen with deep empathy and clinical experience.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      ),
    },
    {
      id: 'wellness-plan',
      title: 'Personal Wellness Plan',
      description:
        'Co-create a personalized daily wellness strategy containing mindfulness, breathwork, cognitive exercises, and practical sleep and energy routines.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
    },
    {
      id: 'followup',
      title: 'Follow-up Support',
      description:
        'Continuous support beyond the therapy chair. Enjoy periodic check-ins, tracking tools, and custom exercises designed to support you long-term.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
    {
      id: 'assessment',
      title: 'Mental Health Assessment',
      description:
        'Scientifically grounded clinical screening tools to evaluate symptoms of anxiety, stress, or depression. Receive professional interpretation.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      id: 'crisis',
      title: 'Crisis Support',
      description:
        'Immediate, urgent emotional first aid. Direct access to 24/7 emergency hotlines, grounding resources, and safety protocol toolkits.',
      icon: (
        <svg className="h-6 w-6 text-shehealy-rose-text" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
      isCrisis: true,
    },
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Glowy background blobs */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.95),transparent_24%),radial-gradient(circle_at_82%_16%,rgba(223,204,255,0.68),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#fbf4fb_46%,#f2e8f7_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.26)_40%,rgba(255,255,255,0)_100%)] opacity-70" />
        
        <motion.div
          animate={{ y: [0, -18, 0], x: [0, 10, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-rose-200/60 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 20, 0], x: [0, -12, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-[-6rem] top-10 h-72 w-72 rounded-full bg-shehealy-lilac-300/60 blur-3xl"
        />

        <div className="relative mx-auto flex min-h-[90vh] w-full max-w-7xl flex-col px-6 pb-14 pt-6 sm:px-8 lg:px-10">
          <PublicSiteHeader
            navLinks={publicMarketingNavLinks}
            currentPath="/services/mental-health"
          />

          <div className="grid flex-1 items-center gap-12 lg:grid-cols-[1.03fr_0.97fr] lg:gap-18 pt-8">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={heroContentVariants}
              className="relative z-10"
            >
              <motion.div
                variants={heroItemVariants}
                className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/72 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500 shadow-sm backdrop-blur-md"
              >
                <span className="h-2 w-2 rounded-full bg-shehealy-lilac-400" />
                Services & Support
              </motion.div>
              <motion.p
                variants={heroItemVariants}
                className="mb-5 mt-6 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500"
              >
                Gentle. Safe. Professional.
              </motion.p>
              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-7xl"
              >
                Mental Health & Hormone Tracking
              </motion.h1>
              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                If you are navigating anxiety, stress, emotional weight, life transitions, or
                changes across your cycle, you deserve care designed around your safety. Combine
                compassionate mental health support with hormone tracking to notice patterns in
                your mood, energy, sleep, and overall well-being.
              </motion.p>
              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/healers"
                  className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)]"
                >
                  Consult a Healer
                </Link>
                <Link
                  href="/eiva"
                  className="rounded-full border border-white/75 bg-white/40 px-6 py-3 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white/60 hover:text-shehealy-lilac-600"
                >
                  Chat with Eiva AI
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
                y: [0, -12, 0]
              }}
              transition={{ 
                opacity: { duration: 1, delay: 0.2 },
                scale: { duration: 1, delay: 0.2 },
                y: { duration: 6, repeat: Infinity, ease: 'easeInOut' }
              }}
              className="relative aspect-square w-full max-w-md justify-self-center overflow-hidden rounded-[2.5rem] border border-white/60 bg-white/30 p-4 shadow-[0_20px_50px_rgba(109,87,146,0.12)] backdrop-blur-md lg:max-w-none"
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-shehealy-rose-100/30 to-shehealy-lilac-200/20" />
              <div className="relative h-full w-full overflow-hidden rounded-[2rem]">
                <Image
                  src="/images/services/mental-health-hero.png"
                  alt="Calming illustration representing mental health and hormone tracking support for women"
                  fill
                  priority
                  className="object-cover"
                  sizes="(min-width: 1024px) 40vw, 85vw"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Sub-Services Grid */}
      <SectionReveal as="section" className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-28 sm:px-8 lg:px-10 lg:py-36">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl mb-16">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Our specialized services
            </p>
            <h2 className="font-display text-3xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Comprehensive Support For Your Healing Journey
            </h2>
            <p className="mt-5 text-base text-shehealy-muted sm:text-lg">
              Every woman's mental health and hormonal wellness journey is distinct. We offer
              support ranging from hormone and mood tracking to self-assessments, professional
              therapy, and crisis resources.
            </p>
          </div>

          <motion.div
            variants={cardContainerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-100px' }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {subServices.map((service) => {
              const isCrisis = service.isCrisis;
              return (
                <motion.div
                  key={service.id}
                  variants={cardVariants}
                  whileHover="hover"
                  className={`flex flex-col justify-between rounded-[2rem] border p-8 shadow-sm backdrop-blur-xl transition-all duration-300 ${
                    isCrisis
                      ? 'border-shehealy-rose-border bg-shehealy-rose-soft/80 shadow-[0_12px_30px_rgba(239,191,217,0.18)] hover:border-shehealy-rose-300 hover:shadow-[0_20px_45px_rgba(247,216,234,0.25)]'
                      : 'border-white/50 bg-white/60 shadow-[0_12px_30px_rgba(120,102,158,0.05)] hover:border-shehealy-lilac-300 hover:shadow-[0_20px_45px_rgba(174,135,239,0.15)]'
                  }`}
                >
                  <div>
                    <motion.div
                      variants={iconVariants}
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${
                        isCrisis
                          ? 'bg-shehealy-rose-200/50'
                          : 'bg-shehealy-lilac-100/80'
                      }`}
                    >
                      {service.icon}
                    </motion.div>
                    <h3
                      className={`mt-6 font-display text-xl font-semibold tracking-tight ${
                        isCrisis ? 'text-shehealy-rose-text' : 'text-shehealy-ink'
                      }`}
                    >
                      {service.title}
                    </h3>
                    <p className="mt-4 text-[0.95rem] leading-relaxed text-shehealy-muted">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-8 pt-4">
                    {isCrisis ? (
                      <Link
                        href="#crisis-hotlines"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-shehealy-rose-text hover:underline"
                      >
                        <span>Immediate Helpline Resources</span>
                        <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                          <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </Link>
                    ) : (
                      <Link
                        href={
                          service.id === 'checkup' || service.id === 'assessment'
                            ? '/auth?next=/healie/assessments&type=healie'
                            : '/auth?next=/healie/healers&type=healie'
                        }
                        className="inline-flex items-center gap-1 text-sm font-semibold text-shehealy-lilac-500 hover:text-shehealy-lilac-600 transition"
                      >
                        <span>Get Started</span>
                        <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                          <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </Link>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </SectionReveal>

      {/* Saheli / Eiva AI Highlight */}
      <SectionReveal as="section" className="bg-white px-6 py-24 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-[#f8f5fd]/90 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.06)] md:p-12 lg:p-16">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(238,228,255,0.7),transparent_40%)]" />
            <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500">
                  <Sparkles className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> AI Assistant
                </span>
                <h2 className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-shehealy-ink sm:text-4xl">
                  Not Ready for a Session? Speak to Eiva AI First
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  Eiva is our safe, confidential AI assistant designed to listen to you 24/7. 
                  She can help you reflect on emotional symptoms and hormone-related patterns,
                  suggest grounding techniques for acute anxiety, or guide you through an initial
                  check-up to see if professional counseling is the right fit.
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link
                    href="/eiva-session"
                    className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600"
                  >
                    Start a Conversation
                  </Link>
                </div>
              </div>
              <div className="flex justify-center lg:justify-end">
                <div className="relative h-60 w-60 rounded-full bg-[radial-gradient(circle,#efe6ff,transparent_70%)] flex items-center justify-center">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    whileHover={{ scale: 1.06, rotate: 6 }}
                    className="h-44 w-44 rounded-full bg-white flex items-center justify-center shadow-md border border-white/80 cursor-pointer"
                  >
                    {/* Decorative AI spark icon */}
                    <svg className="h-16 w-16 text-shehealy-lilac-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l-.813-5.096L3 15l5.187-.813L9 9l.813 5.187L15 15l-5.187.813zM19.071 4.929l-.707 3.535-3.536.708 3.536.707.707 3.536.707-3.536 3.536-.707-3.536-.708-.707-3.535z" />
                    </svg>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Crisis Hotlines section */}
      <SectionReveal id="crisis-hotlines" as="section" className="border-t border-shehealy-line-soft bg-shehealy-rose-soft/20 px-6 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <h2 className="font-display text-2xl font-bold text-shehealy-rose-text">
            Emergency & Crisis Lifelines
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-shehealy-muted max-w-2xl mx-auto">
            If you are in immediate danger of hurting yourself, experiencing a medical emergency, or going through severe emotional distress, 
            please reach out immediately to professional crisis services. SheHealy is not an emergency response service.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <motion.div
              whileHover={{ y: -6, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 hover:shadow-md transition-colors"
            >
              <h3 className="text-sm font-bold text-shehealy-ink uppercase tracking-wider">Tele-MANAS Helpline</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">14416</p>
              <p className="text-xs font-semibold text-shehealy-muted mt-1">or 1800-891-4416</p>
              <p className="mt-2 text-xs text-shehealy-muted leading-relaxed">
                Govt. of India's 24/7 mental health helpline. Toll-free, confidential, and multi-lingual.
              </p>
            </motion.div>
            <motion.div
              whileHover={{ y: -6, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 hover:shadow-md transition-colors"
            >
              <h3 className="text-sm font-bold text-shehealy-ink uppercase tracking-wider">Kiran Mental Health</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">1800-599-0019</p>
              <p className="mt-3 text-xs text-shehealy-muted leading-relaxed">
                24/7 toll-free helpline by Ministry of Social Justice & Empowerment, Government of India.
              </p>
            </motion.div>
            <motion.div
              whileHover={{ y: -6, scale: 1.02 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 hover:shadow-md transition-colors"
            >
              <h3 className="text-sm font-bold text-shehealy-ink uppercase tracking-wider">Vandrevala Foundation</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">+91 9999 666 555</p>
              <p className="mt-3 text-xs text-shehealy-muted leading-relaxed">
                24/7 free, confidential mental health counselling helpline and crisis response team.
              </p>
            </motion.div>
          </div>
        </div>
      </SectionReveal>

      {/* Supportive Disclaimer */}
      <section className="bg-white border-t border-shehealy-line-soft px-6 py-8 text-center text-xs text-shehealy-muted">
        <div className="mx-auto max-w-4xl">
          <p>
            <strong>Disclaimer:</strong> EIVA provides digital supportive care, educational tools, hormone-tracking reflections, and access to independent, certified healthcare professionals. Hormone tracking is informational and does not diagnose hormonal conditions. EIVA does not provide clinical diagnoses, prescribe medications, or replace regular in-person medical, gynecological, endocrinological, or psychiatric evaluations.
          </p>
        </div>
      </section>

      <MinimalFooter />
    </div>
  );
}
