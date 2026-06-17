'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { Sparkles, HeartHandshake, Home, Baby, Users, Target } from 'lucide-react';


import {
  PublicSiteHeader,
  MinimalFooter,
  publicMarketingNavLinks,
} from '@/src/features/public/homepage';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

// Framer Motion Variants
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

// Types
type SubService = {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  helpsWith: string;
  practice: string;
};

type Category = 'couples-marriage' | 'family-parenting' | 'connection-resolve';

export function RelationshipFamilyPage() {
  // 1. Tab State
  const [activeTab, setActiveTab] = useState<Category>('couples-marriage');

  // 2. Connection Compass State
  const [compassStep, setCompassStep] = useState(1);
  const [answers, setAnswers] = useState<{
    focus: string;
    challenge: string;
    goal: string;
  }>({
    focus: '',
    challenge: '',
    goal: '',
  });

  const resetCompass = () => {
    setAnswers({ focus: '', challenge: '', goal: '' });
    setCompassStep(1);
  };

  const getCompassRecommendation = () => {
    const { focus } = answers;
    if (focus === 'partner') {
      return {
        title: 'Couples & Marriage Support',
        desc: 'Based on your goals, we suggest exploring Relationship Counseling or Couples Therapy. These sessions help rebuild trust, restore intimacy, and clear communication patterns with your partner.',
        links: [
          { label: 'Explore Couples Therapy', href: '/auth?next=/healie/healers&type=healie' },
          { label: 'Try Relationship Check-up', href: '/auth?next=/healie/assessments&type=healie' },
        ],
      };
    }
    if (focus === 'family' || focus === 'parenting') {
      return {
        title: 'Family & Parenting Coaching',
        desc: 'We suggest exploring Family Counseling or Parenting Support. These paths help resolve household tension, manage major transitions, and build healthy family boundaries with professional guidance.',
        links: [
          { label: 'Consult a Family Specialist', href: '/auth?next=/healie/healers&type=healie' },
          { label: 'Parenting Self-Assessment', href: '/auth?next=/healie/assessments&type=healie' },
        ],
      };
    }
    return {
      title: 'Connection & Conflict Care',
      desc: 'We suggest focusing on Conflict Resolution or Social Connection Support. These tools provide real-time skills to manage disagreements peacefully or build social confidence to expand your support network.',
      links: [
        { label: 'Begin Connection Training', href: '/auth?next=/healie/healers&type=healie' },
        { label: 'Chat with Eiva AI', href: '/eiva-session' },
      ],
    };
  };

  // Sub-services categorized (Healie-centric POV copy)
  const categoriesData: Record<Category, { title: string; desc: string; services: SubService[] }> = {
    'couples-marriage': {
      title: 'Couples & Marriage Support',
      desc: 'Therapy paths designed to heal communication patterns, build trust, and restore closeness with your partner.',
      services: [
        {
          id: 'relationship-counseling',
          title: 'Relationship Counseling',
          description: 'Understand your relationship patterns, improve daily communication, and build a closer, more meaningful bond with your partner.',
          helpsWith: 'Communication gaps, recurring arguments, emotional distance',
          practice: 'Empathetic Listening Loops',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          ),
        },
        {
          id: 'marriage-counseling',
          title: 'Marriage Counseling',
          description: 'Strengthen your commitment, heal past hurts, and work together with your spouse to build a resilient, loving marriage.',
          helpsWith: 'Marital strain, trust transitions, future goal alignment',
          practice: 'Collaborative Vision Boarding',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7a4 4 0 100 8 4 4 0 000-8zM16 9a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          ),
        },
        {
          id: 'couples-therapy',
          title: 'Couples Therapy',
          description: 'Find a safe, neutral space to discuss challenging topics, rebuild trust, and rediscover intimacy with your partner.',
          helpsWith: 'Trust building, sexual intimacy, navigating affair recovery',
          practice: 'Emotionally Focused Therapy (EFT)',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          ),
        },
      ],
    },
    'family-parenting': {
      title: 'Family & Parenting Dynamics',
      desc: 'Professional guides and strategies to resolve household conflicts and confidently manage parenting roles.',
      services: [
        {
          id: 'family-counseling',
          title: 'Family Counseling',
          description: 'Resolve tension between family members, adapt to major household transitions, and cultivate harmony at home.',
          helpsWith: 'Sibling conflict, blended family adjustments, child-parent strain',
          practice: 'Systemic Family Mapping',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          ),
        },
        {
          id: 'parenting-support',
          title: 'Parenting Support',
          description: 'Navigate the rewards and challenges of raising children, set healthy boundaries, and raise a thriving family with confidence.',
          helpsWith: 'Parenting burnout, behavioral challenges, boundary setting',
          practice: 'Positive Discipline Strategy',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          ),
        },
      ],
    },
    'connection-resolve': {
      title: 'Conflict & Connection Care',
      desc: 'Interactive skills to resolve daily disagreements peacefully and grow supportive social connections.',
      services: [
        {
          id: 'conflict-resolution',
          title: 'Conflict Resolution',
          description: 'Learn practical tools to defuse tense arguments, express your needs constructively, and resolve disagreements peacefully.',
          helpsWith: 'Frequent bickering, unexpressed resentment, defensiveness',
          practice: 'Non-Violent Communication (NVC) Framework',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
            </svg>
          ),
        },
        {
          id: 'social-connection',
          title: 'Social Connection Support',
          description: 'Build confidence in making friends, overcome feelings of loneliness, and grow a supportive social circle that nurtures you.',
          helpsWith: 'Social anxiety, loneliness, life-stage friend isolation',
          practice: 'Social Exposure & Boundary Practice',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 10.742l5.632-2.816m0 8.148l-5.632-2.816M12 18a3 3 0 110-6 3 3 0 010 6zm0-9a3 3 0 110-6 3 3 0 010 6zm0 18a3 3 0 110-6 3 3 0 010 6z" />
            </svg>
          ),
        },
      ],
    },
  };

  return (
    <div className="min-h-screen text-shehealy-ink">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Glowy background blobs matching brand theme */}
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
            navLinks={
              publicMarketingNavLinks as unknown as {
                label: string;
                href: string;
              }[]
            }
            currentPath="/services/relationship-family"
          />

          <div className="grid flex-1 items-center gap-12 lg:grid-cols-[1.03fr_0.97fr] lg:gap-18 pt-8">
            {/* Left Content */}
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
                Connect. Heal. Thrive.
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.05em] sm:text-5xl lg:text-7xl"
              >
                Relationship & Family Support
              </motion.h1>
              
              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                Healthy connections are built on understanding and communication. 
                Whether you want to bridge the distance in your partnership, navigate parenting challenges, 
                or heal household conflicts, we provide a warm space and certified healers specialized in 
                helping families thrive.
              </motion.p>
              
              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)] hover:-translate-y-0.5"
                >
                  Consult a Healer
                </Link>
                <Link
                  href="#connection-compass"
                  className="rounded-full border border-white/75 bg-white/40 px-6 py-3 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white/60 hover:text-shehealy-lilac-600 hover:-translate-y-0.5"
                >
                  Find Your Compass
                </Link>
              </motion.div>
            </motion.div>

            {/* Right Zen Visual Container */}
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
              className="relative aspect-square w-full max-w-md justify-self-center lg:justify-self-end"
            >
              {/* Premium Teardrop Frame */}
              <div className="relative aspect-square w-full overflow-hidden rounded-tr-[7rem] rounded-bl-[7rem] rounded-tl-[2rem] rounded-br-[2rem] border border-white/60 bg-white/30 p-4 shadow-[0_20px_50px_rgba(109,87,146,0.12)] backdrop-blur-md">
                <div className="absolute inset-0 bg-gradient-to-tr from-shehealy-rose-100/30 to-shehealy-lilac-200/20" />
                <div className="relative h-full w-full overflow-hidden rounded-tr-[6.5rem] rounded-bl-[6.5rem] rounded-tl-[1.5rem] rounded-br-[1.5rem]">
                  <Image
                    src="/images/services/relationship-family-hero.png"
                    alt="Tranquil illustration representing family and relationship support"
                    fill
                    priority
                    className="object-cover"
                    sizes="(min-width: 1024px) 40vw, 85vw"
                  />
                </div>
              </div>

              {/* Floating brand color indicator dots */}
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -right-4 top-1/4 h-8 w-8 rounded-full bg-shehealy-lilac-300/40 blur-sm border border-shehealy-lilac-300/60"
              />
              <motion.div
                animate={{ scale: [1.2, 1, 1.2], opacity: [0.7, 0.4, 0.7] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -left-6 bottom-1/4 h-12 w-12 rounded-full bg-shehealy-rose-300/30 blur-sm border border-shehealy-rose-300/50"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Connection Compass Interactive Widget */}
      <SectionReveal id="connection-compass" as="section" className="px-6 py-20 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-[2.5rem] border border-white/60 bg-white/60 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.06)] backdrop-blur-xl md:p-12">
            
            <div className="text-center mb-10">
              <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500 border border-white">
                <Sparkles className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> Interactive Tool
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-shehealy-ink">
                Find Your Path: The Connection Compass
              </h2>
              <p className="mt-3 text-sm text-shehealy-muted max-w-xl mx-auto">
                Navigate your relationship dynamics by answering 3 quick questions. We will guide you 
                to the specific care models and healers designed for your current needs.
              </p>
            </div>

            <div className="min-h-[220px]">
              <AnimatePresence mode="wait">
                {/* Step 1: Connection Focus */}
                {compassStep === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <p className="text-center font-semibold text-shehealy-ink">Step 1: What dynamic are you focusing on today?</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, focus: 'partner' }));
                          setCompassStep(2);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center flex items-center justify-center gap-2"
                      >
                        <HeartHandshake className="h-4 w-4 text-shehealy-lilac-500 shrink-0" /> Partner & Marriage Dynamics
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, focus: 'family' }));
                          setCompassStep(2);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center flex items-center justify-center gap-2"
                      >
                        <Home className="h-4 w-4 text-shehealy-lilac-500 shrink-0" /> Household & Family Harmony
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, focus: 'parenting' }));
                          setCompassStep(2);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center flex items-center justify-center gap-2"
                      >
                        <Baby className="h-4 w-4 text-shehealy-lilac-500 shrink-0" /> Parenting & Raising Children
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, focus: 'social' }));
                          setCompassStep(2);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center flex items-center justify-center gap-2"
                      >
                        <Users className="h-4 w-4 text-shehealy-lilac-500 shrink-0" /> Friendships & Social Connection
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Step 2: Challenge Type */}
                {compassStep === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <p className="text-center font-semibold text-shehealy-ink">Step 2: Which describes your situation best?</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, challenge: 'disconnected' }));
                          setCompassStep(3);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        We feel distant or disconnected
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, challenge: 'conflict' }));
                          setCompassStep(3);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        We are navigating active conflict
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, challenge: 'transition' }));
                          setCompassStep(3);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        We are adapting to a major transition
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, challenge: 'growth' }));
                          setCompassStep(3);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        I want to grow my communication skills
                      </button>
                    </div>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setCompassStep(1)}
                        className="text-xs font-semibold text-shehealy-muted hover:underline cursor-pointer"
                      >
                        Go Back
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Step 3: Goals */}
                {compassStep === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <p className="text-center font-semibold text-shehealy-ink">Step 3: What is your primary goal?</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, goal: 'trust' }));
                          setCompassStep(4);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        Rebuild trust and emotional safety
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, goal: 'defuse' }));
                          setCompassStep(4);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        Defuse tension and stop circular arguments
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, goal: 'boundaries' }));
                          setCompassStep(4);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        Establish healthy parenting boundaries
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, goal: 'network' }));
                          setCompassStep(4);
                        }}
                        className="rounded-2xl border border-white/70 bg-white/40 p-5 text-sm font-semibold transition hover:border-shehealy-lilac-300 hover:bg-white/80 cursor-pointer text-center"
                      >
                        Grow my social circle and community
                      </button>
                    </div>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setCompassStep(2)}
                        className="text-xs font-semibold text-shehealy-muted hover:underline cursor-pointer"
                      >
                        Go Back
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Step 4: Recommendation Results */}
                {compassStep === 4 && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="text-center space-y-6 max-w-2xl mx-auto p-4"
                  >
                    <h3 className="font-display text-2xl font-bold text-shehealy-ink flex items-center justify-center gap-2">
                      <Target className="h-6 w-6 text-shehealy-lilac-500 shrink-0" /> Recommended Track: {getCompassRecommendation().title}
                    </h3>
                    <p className="text-sm leading-relaxed text-shehealy-muted">
                      {getCompassRecommendation().desc}
                    </p>
                    <div className="flex flex-wrap justify-center gap-4 pt-4">
                      {getCompassRecommendation().links.map((link) => (
                        <Link
                          key={link.label}
                          href={link.href}
                          className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-xs font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.3)] transition hover:bg-shehealy-lilac-600"
                        >
                          {link.label}
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={resetCompass}
                        className="rounded-full border border-white/80 bg-white/60 px-6 py-3 text-xs font-semibold text-shehealy-ink shadow-sm transition hover:bg-white"
                      >
                        Start Over
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </div>
      </SectionReveal>

      {/* Sub-Services Pillars Section */}
      <SectionReveal as="section" className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-28 sm:px-8 lg:px-10 lg:py-36">
        <div className="mx-auto max-w-7xl">
          
          {/* Header Description */}
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Pillars of Connection
            </p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Nurturing Stronger Relationships
            </h2>
            <p className="mt-5 text-base text-shehealy-muted">
              Select one of our specialized domains of support below to explore communication methods, 
              parenting toolkits, and social guides tailored specifically to your circumstances.
            </p>
          </div>

          {/* Interactive Navigation Tabs */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex rounded-full border border-white/80 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveTab('couples-marriage')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'couples-marriage'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <HeartHandshake className="h-3.5 w-3.5 shrink-0" /> Couples & Marriage
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('family-parenting')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'family-parenting'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Home className="h-3.5 w-3.5 shrink-0" /> Family & Parenting
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('connection-resolve')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'connection-resolve'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" /> Conflict & Social
              </button>
            </div>
          </div>

          {/* Grid Container with dynamic content switching */}
          <div className="min-h-[400px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.4 }}
                className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                {categoriesData[activeTab].services.map((service) => {
                  return (
                    <motion.div
                      key={service.id}
                      variants={cardVariants}
                      whileHover="hover"
                      className="flex flex-col justify-between rounded-[2rem] border border-white/50 bg-white/60 p-8 shadow-[0_12px_30px_rgba(120,102,158,0.05)] hover:border-shehealy-lilac-300 hover:shadow-[0_20px_45px_rgba(174,135,239,0.15)] backdrop-blur-xl transition-all duration-300"
                    >
                      <div>
                        {/* Icon */}
                        <motion.div
                          variants={iconVariants}
                          className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-shehealy-lilac-100/80 text-shehealy-lilac-500"
                        >
                          {service.icon}
                        </motion.div>
                        
                        {/* Title */}
                        <h3 className="mt-6 font-display text-xl font-semibold tracking-tight text-shehealy-ink">
                          {service.title}
                        </h3>
                        
                        {/* Description */}
                        <p className="mt-3 text-[0.95rem] leading-relaxed text-shehealy-muted">
                          {service.description}
                        </p>

                        {/* Extra Actionable Details */}
                        <div className="mt-6 space-y-2.5 border-t border-shehealy-line-soft pt-4 text-sm">
                          <div>
                            <span className="font-semibold text-shehealy-ink">Helps with: </span>
                            <span className="text-shehealy-muted">{service.helpsWith}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-shehealy-ink">Core Practice: </span>
                            <span className="text-shehealy-muted">{service.practice}</span>
                          </div>
                        </div>
                      </div>

                      {/* CTA */}
                      <div className="mt-8 pt-2">
                        <Link
                          href="/auth?next=/healie/healers&type=healie"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-shehealy-lilac-500 hover:text-shehealy-lilac-600 transition"
                        >
                          <span>Begin Session</span>
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                            <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </Link>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </SectionReveal>

      {/* Self-Assessment CTA Banner */}
      <SectionReveal as="section" className="px-6 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white/50 p-8 shadow-[0_12px_30px_rgba(109,87,146,0.04)] backdrop-blur-md text-center">
            <div className="absolute inset-0 bg-gradient-to-r from-shehealy-rose-100/10 via-transparent to-shehealy-lilac-100/10" />
            <div className="relative">
              <h3 className="font-display text-xl font-bold text-shehealy-ink">
                Not sure where to begin your connection journey?
              </h3>
              <p className="mt-2 text-sm text-shehealy-muted max-w-xl mx-auto">
                Take our gentle, private connection index assessment. We will help map your family 
                or relationship dynamics and suggest the best support paths tailored for you.
              </p>
              <div className="mt-5">
                <Link
                  href="/auth?next=/healie/assessments&type=healie"
                  className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-500 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600"
                >
                  Start Guided Assessment
                  <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Saheli / Eiva AI Highlight */}
      <SectionReveal as="section" className="bg-white/40 border-t border-shehealy-line-soft px-6 py-24 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-[#fbf9ff]/90 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.04)] md:p-12 lg:p-16">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(238,228,255,0.6),transparent_40%)]" />
            <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500">
                  <Sparkles className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> AI Assistant
                </span>
                <h2 className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-shehealy-ink sm:text-4xl">
                  Seek confidential guidance with Eiva AI
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  Eiva is here 24/7 to listen to your relationship challenges and family goals. 
                  She can share conflict resolution templates, guide you through constructive dialogue 
                  scripts, or check if consulting a licensed family healer would be beneficial for you.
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
            If you are in immediate danger of hurting yourself, experiencing domestic violence, or undergoing severe emotional distress, 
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
                Govt. of India\'s 24/7 mental health helpline. Toll-free, confidential, and multi-lingual.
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
      <section className="bg-white border-t border-shehealy-line-soft px-6 py-8 text-center text-xs text-shehealy-muted font-light">
        <div className="mx-auto max-w-4xl">
          <p>
            <strong>Disclaimer:</strong> SheHealy provides digital supportive care, educational tools, and access 
            to independent, certified healthcare professionals. SheHealy does not provide clinical diagnoses, 
            prescribe medications, or replace regular in-person medical/psychiatric evaluations.
          </p>
        </div>
      </section>

      <MinimalFooter />
    </div>
  );
}
