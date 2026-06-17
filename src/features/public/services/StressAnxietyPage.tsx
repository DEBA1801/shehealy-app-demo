'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Shield, Wind, Moon, Zap, Heart, Sparkles } from 'lucide-react';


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
  technique: string;
};

type Category = 'mind-body' | 'stress-burnout' | 'coping-emotions';

export function StressAnxietyPage() {
  // Tab State
  const [activeTab, setActiveTab] = useState<Category>('mind-body');

  // Breathing Space State (4-7-8 method)
  const [isBreathing, setIsBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');
  const [breathTimer, setBreathTimer] = useState(4);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Breathing Loop Effect
  useEffect(() => {
    if (isBreathing) {
      timerRef.current = setInterval(() => {
        setBreathTimer((prev) => {
          if (prev <= 1) {
            // Transition to next phase
            if (breathPhase === 'inhale') {
              setBreathPhase('hold');
              return 7;
            } else if (breathPhase === 'hold') {
              setBreathPhase('exhale');
              return 8;
            } else {
              setBreathPhase('inhale');
              return 4;
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setBreathPhase('inhale');
      setBreathTimer(4);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isBreathing, breathPhase]);

  // Breathing progress circle scaling
  const getCircleScale = () => {
    if (!isBreathing) return 1.0;
    if (breathPhase === 'inhale') {
      const pct = (4 - breathTimer) / 4;
      return 1.0 + pct * 0.6;
    }
    if (breathPhase === 'hold') {
      return 1.6;
    }
    const pct = (8 - breathTimer) / 8;
    return 1.6 - pct * 0.6;
  };

  const getBreathInstruction = () => {
    if (!isBreathing) return 'Take a slow deep breath to start';
    if (breathPhase === 'inhale') return 'Inhale slowly and deeply...';
    if (breathPhase === 'hold') return 'Hold your breath gently...';
    return 'Exhale slowly, releasing all tension...';
  };

  const getBreathColorClass = () => {
    if (!isBreathing) return 'bg-shehealy-lilac-400';
    if (breathPhase === 'inhale') return 'bg-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.5)]';
    if (breathPhase === 'hold') return 'bg-sky-400 shadow-[0_0_30px_rgba(56,189,248,0.5)]';
    return 'bg-pink-400 shadow-[0_0_30px_rgba(244,63,94,0.5)]';
  };

  // Sub-services categorized (Healie-centric Copy)
  const categoriesData: Record<Category, { title: string; desc: string; services: SubService[] }> = {
    'mind-body': {
      title: 'Mindfulness & Sleep',
      desc: 'Grounding routines, bedtime science, and meditative exercises designed to calm active thoughts.',
      services: [
        {
          id: 'mindfulness',
          title: 'Mindfulness',
          description: 'Enjoy guided practices that bring your awareness back to the present moment, helping you feel centered and peaceful.',
          helpsWith: 'Sensory overload, racing thoughts, daily anxiety spikes',
          technique: '5-4-3-2-1 Somatic Grounding',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m11.314 11.314l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          ),
        },
        {
          id: 'meditation',
          title: 'Meditation Support',
          description: 'Access simple meditations to quiet your thoughts, improve your focus, and connect deeply with yourself.',
          helpsWith: 'Mental chatter, self-doubt, inner restlessness',
          technique: 'Loving-Kindness (Metta) Focus',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 14h6a6 6 0 016 6v2M3 6h16a4 4 0 014 4v2" />
            </svg>
          ),
        },
        {
          id: 'better-sleep',
          title: 'Better Sleep Support',
          description: 'Calm your mind before bed, establish restful wind-down routines, and get the deep, restorative sleep you deserve.',
          helpsWith: 'Insomnia, twilight anxiety, irregular sleep patterns',
          technique: 'NSDR (Non-Sleep Deep Rest) Protocol',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          ),
        },
      ],
    },
    'stress-burnout': {
      title: 'Stress & Burnout Recovery',
      desc: 'Coaching and tools to reclaim your physical energy, set healthy boundaries, and lower chronic stress hormones.',
      services: [
        {
          id: 'stress-management',
          title: 'Stress Management',
          description: 'Find practical ways to ease your daily tension, understand what triggers your stress, and regain your peace of mind.',
          helpsWith: 'Chronic work stress, physiological tension, cortisol spikes',
          technique: 'Biofeedback & Cortisol Journaling',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0l-3-9zm12 0l3 1m0 0l-3 9a5.002 5.002 0 006.001 0l-3-9zM12 3v18m-6-3h12" />
            </svg>
          ),
        },
        {
          id: 'burnout-recovery',
          title: 'Burnout Recovery',
          description: 'Gently restore your energy, set healthy personal boundaries, and recover from deep physical and emotional exhaustion.',
          helpsWith: 'Adrenal fatigue, occupational burnout, emotional depletion',
          technique: 'Energetic Rebalancing Plan',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          ),
        },
        {
          id: 'emotional-strength',
          title: 'Emotional Strength',
          description: 'Build your inner resilience and self-compassion so you can navigate life\'s ups and downs with confidence.',
          helpsWith: 'Self-criticism, fear of failure, life transition fatigue',
          technique: 'Resilience Mapping Exercises',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 21l8-16 8 16M3 21l4-8 4 8m-4-8l4-4 4 4" />
            </svg>
          ),
        },
      ],
    },
    'coping-emotions': {
      title: 'Coping & Emotion Management',
      desc: 'Distress tolerance tools, emotion charting, and cognitive coping mechanisms for real-time relief.',
      services: [
        {
          id: 'anxiety-support',
          title: 'Anxiety Support',
          description: 'Learn gentle grounding tools and calming breathing patterns to soothe your mind and body when anxiety or panic strikes.',
          helpsWith: 'Panic attacks, heart racing, acute dread episodes',
          technique: 'Vagus Nerve Stimulation Routines',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ),
        },
        {
          id: 'emotion-management',
          title: 'Emotion Management',
          description: 'Learn to understand and flow with your intense feelings without judgment, finding your inner balance.',
          helpsWith: 'Mood swings, sudden sadness, overwhelming frustration',
          technique: 'CBT Affective Labeling',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          ),
        },
        {
          id: 'coping-skills',
          title: 'Coping Skills',
          description: 'Build a personal toolkit of simple, everyday practices to calm your nervous system and soothe distress in real-time.',
          helpsWith: 'Distress, emotional triggers, nervous system activation',
          technique: 'DBT Distress Tolerance Skills',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m-2 2a2 2 0 002-2m0 0a2 2 0 11-4 0 2 2 0 014 0zM12 11l-4 4m-2 2l-2 2M6 21h4v-2H8v-2H6v-2h2" />
            </svg>
          ),
        },
      ],
    },
  };

  return (
    <div className="min-h-screen text-shehealy-ink">
      
      {/* Hero Section with standard site backgrounds */}
      <section className="relative overflow-hidden">
        {/* Glowy background blobs matching standard portal pages */}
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
            currentPath="/services/stress-anxiety"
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
                Gentle. Safe. Empathetic.
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.05em] sm:text-5xl lg:text-7xl"
              >
                Stress & Anxiety Care
              </motion.h1>
              
              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                When anxiety and burnout feel isolating, you deserve care designed around your safety. 
                Discover a gentle space where you can explore custom wellness tools, learn grounding 
                exercises, and connect with empathetic specialists who listen and understand your journey.
              </motion.p>
              
              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)] hover:-translate-y-0.5"
                >
                  Consult a Healer
                </Link>
                <Link
                  href="#breathing-space"
                  className="rounded-full border border-white/75 bg-white/40 px-6 py-3 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white/60 hover:text-shehealy-lilac-600 hover:-translate-y-0.5"
                >
                  Try Breathing Space
                </Link>
              </motion.div>
            </motion.div>

            {/* Right Zen Blob Visual */}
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
              {/* Teardrop visual frame aligned with theme colors */}
              <div className="relative aspect-square w-full overflow-hidden rounded-tr-[7rem] rounded-bl-[7rem] rounded-tl-[2rem] rounded-br-[2rem] border border-white/60 bg-white/30 p-4 shadow-[0_20px_50px_rgba(109,87,146,0.12)] backdrop-blur-md">
                <div className="absolute inset-0 bg-gradient-to-tr from-shehealy-rose-100/30 to-shehealy-lilac-200/20" />
                <div className="relative h-full w-full overflow-hidden rounded-tr-[6.5rem] rounded-bl-[6.5rem] rounded-tl-[1.5rem] rounded-br-[1.5rem]">
                  <Image
                    src="/images/services/stress-anxiety-hero.png"
                    alt="Tranquil illustration representing stress relief, anxiety support, and emotional strength"
                    fill
                    priority
                    className="object-cover"
                    sizes="(min-width: 1024px) 40vw, 85vw"
                  />
                </div>
              </div>

              {/* Floating breathing decorative dots matching brand theme */}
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

      {/* Interactive Breathing Space Widget */}
      <SectionReveal id="breathing-space" as="section" className="px-6 py-20 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-[2.5rem] border border-white/60 bg-white/60 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.06)] backdrop-blur-xl md:p-12">
            <div className="grid gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center">
              
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500 border border-white">
                  <Shield className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> Safe Space
                </span>
                <h2 className="mt-6 font-display text-3xl font-semibold leading-tight text-shehealy-ink sm:text-4xl">
                  Take a Moment for Yourself: The 4-7-8 Breathing Guide
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted">
                  If you are feeling overwhelmed, try this simple breathing method to quiet your mind and soothe your body in real-time. 
                  Inhale for 4 seconds, hold for 7, and exhale for 8. Let us guide you to a calmer space.
                </p>
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => setIsBreathing((prev) => !prev)}
                    className={`rounded-full px-6 py-3 text-sm font-semibold transition cursor-pointer ${
                      isBreathing
                        ? 'bg-shehealy-rose-300 hover:bg-shehealy-rose-200 text-shehealy-rose-text shadow-[0_4px_18px_rgba(247,216,234,0.35)]'
                        : 'bg-shehealy-lilac-500 hover:bg-shehealy-lilac-600 text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)]'
                    }`}
                  >
                    {isBreathing ? 'Stop Exercise' : 'Start Breathing Exercise'}
                  </button>
                </div>
              </div>

              {/* Animated Ring Display */}
              <div className="flex flex-col items-center justify-center p-4">
                <div className="relative flex h-56 w-56 items-center justify-center rounded-full bg-white/40 border border-white/60 shadow-inner">
                  {/* Dynamic Scaled Breathing Circle */}
                  <motion.div
                    animate={{ scale: getCircleScale() }}
                    transition={{ duration: 1, ease: 'easeInOut' }}
                    className={`absolute h-24 w-24 rounded-full opacity-30 transition-colors duration-1000 ${getBreathColorClass()}`}
                  />
                  
                  {/* Core Circle */}
                  <div className="relative z-10 flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white shadow-md border border-white/80 text-center p-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-shehealy-muted">
                      {isBreathing ? breathPhase : 'Ready'}
                    </span>
                    <span className="mt-1 font-display text-3xl font-black text-shehealy-ink flex items-center justify-center">
                      {isBreathing ? `${breathTimer}s` : <Wind className="h-8 w-8 text-shehealy-lilac-500" />}
                    </span>
                  </div>
                </div>
                
                <p className="mt-6 text-sm font-semibold text-shehealy-muted text-center h-5">
                  {getBreathInstruction()}
                </p>
              </div>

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
              Pillars of Serenity
            </p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Your Path to Emotional Balance
            </h2>
            <p className="mt-5 text-base text-shehealy-muted">
              Every mind is different. Explore our specialized care paths below to find the specific tools, 
              exercises, and sleep guides that fit your personal daily routine.
            </p>
          </div>

          {/* Interactive Navigation Tabs (using brand colors) */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex rounded-full border border-white/80 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveTab('mind-body')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'mind-body'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" /> Mind & Sleep
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stress-burnout')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'stress-burnout'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Zap className="h-3.5 w-3.5 shrink-0" /> Stress & Burnout
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('coping-emotions')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'coping-emotions'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Heart className="h-3.5 w-3.5 shrink-0" /> Coping & Emotions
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
                            <span className="text-shehealy-muted">{service.technique}</span>
                          </div>
                        </div>
                      </div>

                      {/* CTA */}
                      <div className="mt-8 pt-2">
                        <Link
                          href={
                            service.id === 'better-sleep'
                              ? '/auth?next=/healie/assessments&type=healie'
                              : '/auth?next=/healie/healers&type=healie'
                          }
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
                Not sure what level of support you need?
              </h3>
              <p className="mt-2 text-sm text-shehealy-muted max-w-xl mx-auto">
                Take our gentle, private assessment to understand your current stress levels. 
                We will help map your symptoms and suggest the best personalized care options for you.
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
                  Feeling overwhelmed? Talk with Eiva AI now
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  Eiva is here to provide you with immediate comfort and exercises. She can walk you through 
                  deep breathing routines (4-7-8 method), guide a mindfulness reset, or check in on your 
                  current burnout levels to help you decide if it is time to consult with an empathetic doctor.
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
