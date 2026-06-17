'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { Sparkles, Sprout, Flower } from 'lucide-react';


import {
  PublicSiteHeader,
  MinimalFooter,
  publicMarketingNavLinks,
} from '@/src/features/public/homepage';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

// Framer Motion Animation Settings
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

// Types
type SubService = {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  helpsWith: string;
  practice: string;
};

type GrowthPhase = 'nurture' | 'navigate' | 'unlock';

interface DimensionData {
  title: string;
  icon: React.ReactNode;
  question: string;
  subTitle: string;
  options: { value: number; label: string }[];
  feedback: Record<number, { text: string; action: string; services: string[] }>;
}

export function WomensWellbeingPage() {
  const [selectedDimension, setSelectedDimension] = useState<string>('selfWorth');
  const [wheelScores, setWheelScores] = useState<Record<string, number>>({
    selfWorth: 3,
    resilience: 3,
    energy: 3,
    harmony: 3
  });

  const dimensionsDb: Record<string, DimensionData> = {
    selfWorth: {
      title: "Self-Worth & Confidence",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
      question: "How securely do you stand in your self-worth, and how quiet is your inner self-critic?",
      subTitle: "1 means highly self-critical/doubtful; 5 means secure and self-compassionate.",
      options: [
        { value: 1, label: "Constant self-doubt & heavy self-criticism" },
        { value: 2, label: "Struggling with imposter syndrome or self-worth" },
        { value: 3, label: "Moderately confident but self-critical under stress" },
        { value: 4, label: "Generally secure and kind to myself" },
        { value: 5, label: "Strong, resilient self-confidence & self-worth" }
      ],
      feedback: {
        1: {
          text: "You are dealing with severe self-doubt and critical thoughts. It's exhausting to constantly critique yourself. You deserve support in cultivating gentle self-compassion.",
          action: "Try a 5-minute mirror affirmation: look at yourself kindly and list one thing you did today without criticizing any flaws.",
          services: ["Self-Confidence Support", "Women's Mental Health"]
        },
        2: {
          text: "Imposter syndrome and self-worth struggles are weighing you down. You are doing much better than your inner critic tells you.",
          action: "Write down three micro-wins from this week, no matter how small, and read them aloud.",
          services: ["Self-Confidence Support", "Personal Growth Coaching"]
        },
        3: {
          text: "You have a solid foundation, but stress can easily trigger self-criticism. Working on active boundary setting and self-compassion will help you stay grounded.",
          action: "Set a boundary today: politely decline one extra demand to prioritize your own peace.",
          services: ["Self-Confidence Support", "Personal Growth Coaching"]
        },
        4: {
          text: "You maintain a healthy level of self-worth and bounce back quickly from setbacks. That is a wonderful strength!",
          action: "Keep practicing daily self-validation. Write one thing you appreciate about your personality.",
          services: ["Personal Growth Coaching", "Happiness Coaching"]
        },
        5: {
          text: "You have a highly secure and compassionate relationship with yourself. You are well-positioned to coach or support others, or focus on advanced personal goals!",
          action: "Reflect on how you can share your positive mindset to inspire someone in your circle.",
          services: ["Happiness Coaching", "Personal Growth Coaching"]
        }
      }
    },
    resilience: {
      title: "Transition Resilience",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
        </svg>
      ),
      question: "How easily do you navigate major changes (career, academic pressure, parenting shifts, relocation)?",
      subTitle: "1 means completely overwhelmed by change; 5 means highly adaptable and calm.",
      options: [
        { value: 1, label: "Paralyzed or deeply anxious about changes" },
        { value: 2, label: "Struggling to adjust and feeling out of control" },
        { value: 3, label: "Slowly adapting, but carrying high stress levels" },
        { value: 4, label: "Handling transitions with steady adaptability" },
        { value: 5, label: "Thriving in dynamic environments and new chapters" }
      ],
      feedback: {
        1: {
          text: "Navigating major shifts can feel paralyzing. It is completely natural to seek a sense of control. You don't have to navigate this transition alone.",
          action: "Focus only on the next 2 hours. What is one tiny, immediate action you can control?",
          services: ["Life Changes Support", "Teen Support", "Student Support"]
        },
        2: {
          text: "You are carrying high anxiety about recent changes. Finding grounding techniques will help reduce this overwhelm.",
          action: "Spend 5 minutes listing what has changed versus what remains stable in your life to re-anchor your thoughts.",
          services: ["Life Changes Support", "Student Support"]
        },
        3: {
          text: "You are adjusting, but the stress is taking a toll. Integrating grounding habits can ease this transition.",
          action: "Take a 10-minute walk outside without checking your phone to reset your nervous system.",
          services: ["Life Changes Support", "Personal Growth Coaching"]
        },
        4: {
          text: "You handle transitions well and maintain a steady outlook. Keep leaning on your supportive routines.",
          action: "Reflect on a past transition you navigated successfully and note what worked then.",
          services: ["Personal Growth Coaching", "Life Changes Support"]
        },
        5: {
          text: "You are highly adaptable and view transitions as opportunities for growth. This resilience is a superpower!",
          action: "Set a new, inspiring personal milestone for this next chapter.",
          services: ["Personal Growth Coaching", "Happiness Coaching"]
        }
      }
    },
    energy: {
      title: "Boundary & Energy Balance",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
        </svg>
      ),
      question: "How well do you protect your personal time, say 'no', and manage caregiver responsibilities?",
      subTitle: "1 means completely drained/no boundaries; 5 means clear boundaries and well-rested.",
      options: [
        { value: 1, label: "Running on empty, constant people-pleasing" },
        { value: 2, label: "Feeling depleted, unable to say no without guilt" },
        { value: 3, label: "Setting some boundaries but feeling caregiver strain" },
        { value: 4, label: "Protecting my time and energy reasonably well" },
        { value: 5, label: "Highly energized, clear boundaries and deep rest" }
      ],
      feedback: {
        1: {
          text: "You are running on empty. Constantly prioritizing others at the cost of your health leads to deep exhaustion. You deserve a pause.",
          action: "Declare a 30-minute 'do not disturb' window today just for yourself.",
          services: ["Caregiver Support", "Postpartum Support"]
        },
        2: {
          text: "You feel guilty saying no, which is draining your battery. Remember: saying no to others is saying yes to your well-being.",
          action: "Practice saying: 'I'd love to help, but I don't have the capacity for this right now.'",
          services: ["Caregiver Support", "Self-Confidence Support"]
        },
        3: {
          text: "You set boundaries occasionally, but caregiving or family obligations frequently cross them.",
          action: "Delegate or share one recurring task with a partner or family member today.",
          services: ["Caregiver Support", "Postpartum Support"]
        },
        4: {
          text: "You have a solid balance and protect your battery well. You recognize when to step back.",
          action: "Schedule a regular weekly rest block to ensure you consistently recharge.",
          services: ["Caregiver Support", "Personal Growth Coaching"]
        },
        5: {
          text: "You set exemplary boundaries and feel fully rested. Your energy balance is highly sustainable!",
          action: "Write down your boundary rules so you can keep them active during stressful times.",
          services: ["Personal Growth Coaching", "Happiness Coaching"]
        }
      }
    },
    harmony: {
      title: "Emotional Harmony",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
      question: "How aligned do you feel with daily joy, gratitude, and managing emotional mood shifts?",
      subTitle: "1 means daily flat or severe mood shifts; 5 means emotionally content and joyful.",
      options: [
        { value: 1, label: "Feeling emotionally flat, depleted, or severe shifts" },
        { value: 2, label: "Struggling to find joy, feeling high stress/frustration" },
        { value: 3, label: "Having emotional highs and lows but managing okay" },
        { value: 4, label: "Experiencing regular joy, gratitude, and stability" },
        { value: 5, label: "Fully content, connected with deep joy and purpose" }
      ],
      feedback: {
        1: {
          text: "You are experiencing emotional flattening or severe strain. Your feelings are signaling that you need a safe space to process what is happening.",
          action: "Spend 5 minutes free-writing your heaviest emotions on paper, then safely discard it as a symbol of release.",
          services: ["Women's Mental Health", "Happiness Coaching"]
        },
        2: {
          text: "Joy feels far away right now. Stress and frustration are blocking your emotional harmony.",
          action: "Identify one small thing that made you smile today, even if it was just a warm cup of tea.",
          services: ["Women's Mental Health", "Happiness Coaching"]
        },
        3: {
          text: "You experience emotional shifts but manage to pull through. Practicing daily gratitude could help stabilize your mood.",
          action: "Write down three things you are grateful for right now before you sleep.",
          services: ["Happiness Coaching", "Women's Mental Health"]
        },
        4: {
          text: "You experience consistent joy and emotional harmony. You feel connected and balanced.",
          action: "Spend a few minutes sharing your positive energy with a friend or loved one.",
          services: ["Happiness Coaching", "Personal Growth Coaching"]
        },
        5: {
          text: "You are in a beautiful state of peace, joy, and emotional contentment. You have strong emotional resilience!",
          action: "Set an intention to carry this harmony through any unexpected hurdles this week.",
          services: ["Happiness Coaching", "Personal Growth Coaching"]
        }
      }
    }
  };

  // 9 Sub-services split into 3 Phases
  const subServicesByPhase: Record<GrowthPhase, { phaseTitle: string; phaseDesc: string; services: SubService[] }> = {
    nurture: {
      phaseTitle: 'Phase I: Nurturing the Foundation',
      phaseDesc: 'Compassionate, safe care to ground your mental well-being, manage transition strains, and rebuild inner worth.',
      services: [
        {
          id: 'womens-mental-health',
          title: "Women's Mental Health",
          description: "Empathetic, specialist-guided counseling addressing hormonal changes, anxiety, self-esteem, and social pressure.",
          helpsWith: "Hormonal mood shifts, gender-specific stressors, burnout",
          practice: "CBT-backed emotional mapping",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          )
        },
        {
          id: 'postpartum-support',
          title: "Postpartum Support",
          description: "A secure space to navigate baby blues, postpartum anxiety/depression, body image, and the identity shift of motherhood.",
          helpsWith: "Postpartum distress, new mother isolation, maternal burnout",
          practice: "Empathetic check-in & bonding guidance",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m11.314 11.314l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          )
        },
        {
          id: 'self-confidence',
          title: "Self-Confidence Support",
          description: "Silence your inner critic. Learn practical tools to build self-compassion, assertiveness, and authentic pride in your identity.",
          helpsWith: "Imposter syndrome, body dissatisfaction, self-sabotaging thoughts",
          practice: "Self-Compassion journaling & mirroring",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )
        }
      ]
    },
    navigate: {
      phaseTitle: 'Phase II: Navigating Life Transitions',
      phaseDesc: 'Specialized guidance through developmental stages, stressful educational paths, and demanding care roles.',
      services: [
        {
          id: 'teen-support',
          title: "Teen Support",
          description: "Comfortable, relative support for girls navigating school dynamics, social media anxiety, and changing relationships.",
          helpsWith: "Peer pressure, academic stress, self-image concerns",
          practice: "Creative emotion expression & dialogue",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )
        },
        {
          id: 'student-support',
          title: "Student Support",
          description: "Coping mechanisms for exam panic, competitive burnout, career choice stress, and building independent routines.",
          helpsWith: "Performance anxiety, isolation, academic exhaustion",
          practice: "Focus training & stress-offloading rituals",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          )
        },
        {
          id: 'caregiver-support',
          title: "Caregiver Support",
          description: "Preserve your own identity and mental health while caring for children, aging parents, or family member needs.",
          helpsWith: "Compassion fatigue, caregiver guilt, mental load heaviness",
          practice: "Micro-respite plan & boundary mapping",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
            </svg>
          )
        }
      ]
    },
    unlock: {
      phaseTitle: 'Phase III: Unlocking Personal Potential',
      phaseDesc: 'Proactive coaching to navigate key life transitions, clarify values, and spark deep, sustainable happiness.',
      services: [
        {
          id: 'life-changes-support',
          title: "Life Changes Support",
          description: "Navigate career shifting, marriage, relocation, or divorce with cognitive adaptability and emotional support.",
          helpsWith: "Adjustment stress, choice paralysis, emotional grief of transitions",
          practice: "Future-self mapping & adaptation tools",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
          )
        },
        {
          id: 'personal-growth',
          title: "Personal Growth Coaching",
          description: "Clarify core values, identify authentic goals, build sustainable routines, and find your true creative voice.",
          helpsWith: "Lack of direction, habit formation, value misalignment",
          practice: "Goal alignment coaching & lifestyle audit",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          )
        },
        {
          id: 'happiness-coaching',
          title: "Happiness Coaching",
          description: "Integrate positive psychology to expand daily contentment, practice mindfulness, and build gratitude habits.",
          helpsWith: "Chronic low-grade dissatisfaction, emotional flatness",
          practice: "Gratitude anchoring & positive psychology workouts",
          icon: (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.961 0 1.371 1.24.588 1.81l-3.97 2.87a1 1 0 00-.364 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.971-2.87a1 1 0 00-1.175 0l-3.97 2.87c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.364-1.118l-3.97-2.87c-.784-.57-.373-1.81.587-1.81h4.907a1 1 0 00.95-.69l1.519-4.674z" />
            </svg>
          )
        }
      ]
    }
  };

  return (
    <div className="min-h-screen text-shehealy-ink selection:bg-shehealy-rose-200/50">
      
      {/* Hero Section with distinct, warm and artistic gradients */}
      <section className="relative overflow-hidden">
        {/* Glowy background blobs with peach, rose, and soft gold colors */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(253,239,247,0.98),transparent_32%),radial-gradient(circle_at_80%_20%,rgba(238,228,255,0.7),transparent_25%),linear-gradient(180deg,#fffdfd_0%,#faf4fa_50%,#f1e5f5_100%)]" />
        
        {/* Organic floating dynamic shapes */}
        <motion.div
          animate={{ y: [0, -20, 0], x: [0, 15, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-[-6rem] top-32 h-80 w-80 rounded-full bg-shehealy-rose-200/50 blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 24, 0], x: [0, -18, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute right-[-4rem] top-24 h-72 w-72 rounded-full bg-shehealy-lilac-300/40 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-[30%] top-10 h-48 w-48 rounded-full bg-yellow-100/40 blur-2xl"
        />

        <div className="relative mx-auto flex min-h-[92vh] w-full max-w-7xl flex-col px-6 pb-16 pt-6 sm:px-8 lg:px-10">
          <PublicSiteHeader
            navLinks={
              publicMarketingNavLinks as unknown as {
                label: string;
                href: string;
              }[]
            }
            currentPath="/services/womens-wellbeing"
          />

          <div className="grid flex-1 items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 pt-10">
            {/* Left Content (Asymmetric Typography) */}
            <motion.div
              initial="hidden"
              animate="visible"
              variants={heroContentVariants}
              className="relative z-10"
            >
              <motion.div
                variants={heroItemVariants}
                className="inline-flex items-center gap-2 rounded-full border border-shehealy-rose-border bg-shehealy-rose-soft/80 px-4.5 py-1.5 text-[0.7rem] font-bold uppercase tracking-[0.24em] text-shehealy-rose-text shadow-sm backdrop-blur-md"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-shehealy-rose-300 animate-pulse" />
                Flourish & Growth
              </motion.div>
              
              <motion.p
                variants={heroItemVariants}
                className="mb-4 mt-6 text-sm font-semibold uppercase tracking-[0.3em] text-shehealy-rose-text"
              >
                Bloom In Your Own Season.
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.04em] sm:text-5xl lg:text-7.5xl"
              >
                Women’s <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-shehealy-rose-text to-shehealy-lilac-500">
                  Well-being
                </span>
                <br />
                <span className="font-light italic">& Growth</span>
              </motion.h1>
              
              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                You carry so much for others. Here, you are invited to focus back on yourself. 
                Discover a warm, premium space centered on women’s mental health, confidence building, 
                transition navigation, and personalized growth coaching.
              </motion.p>
              
              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="rounded-full bg-shehealy-rose-text px-7 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(138,95,124,0.35)] transition hover:opacity-95 hover:shadow-[0_6px_24px_rgba(138,95,124,0.45)] hover:-translate-y-0.5 cursor-pointer"
                >
                  Find Growth Specialist
                </Link>
                <Link
                  href="#growth-wheel-section"
                  className="rounded-full border border-shehealy-rose-border bg-white/50 px-7 py-3 text-sm font-semibold text-shehealy-rose-text shadow-sm transition hover:bg-white/80 hover:-translate-y-0.5 cursor-pointer"
                >
                  Interactive Growth Wheel
                </Link>
              </motion.div>
            </motion.div>

            {/* Right Artistic Hero Image */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
                y: [0, -10, 0]
              }}
              transition={{ 
                opacity: { duration: 1, delay: 0.15 },
                scale: { duration: 1, delay: 0.15 },
                y: { duration: 7, repeat: Infinity, ease: 'easeInOut' }
              }}
              className="relative w-full max-w-md justify-self-center lg:justify-self-end"
            >
              {/* Large Square Frame */}
              <div className="relative aspect-square w-full overflow-hidden rounded-[3rem] border border-white/70 bg-white/40 p-4 shadow-[0_24px_50px_rgba(138,95,124,0.12)] backdrop-blur-md">
                <div className="absolute inset-0 bg-gradient-to-tr from-shehealy-rose-100/40 via-transparent to-shehealy-lilac-200/30" />
                <div className="relative h-full w-full overflow-hidden rounded-[2.2rem]">
                  <Image
                    src="/images/services/womens-wellbeing-hero.png"
                    alt="Premium illustration of a woman in reflection surrounded by botanical leaves and growth themes"
                    fill
                    priority
                    className="object-cover"
                    sizes="(min-width: 1024px) 40vw, 85vw"
                  />
                </div>
              </div>

              {/* Decorative Botanical Orbs */}
              <motion.div
                animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0.8, 0.5] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -right-5 top-1/3 h-10 w-10 rounded-full bg-shehealy-rose-200/50 blur-sm border border-shehealy-rose-200/60"
              />
              <motion.div
                animate={{ scale: [1.2, 0.95, 1.2], opacity: [0.6, 0.4, 0.6] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -left-6 bottom-1/3 h-12 w-12 rounded-full bg-yellow-100/40 blur-sm border border-yellow-200/40"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Growth Wheel Section */}
      <SectionReveal id="growth-wheel-section" as="section" className="px-6 py-20 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-shehealy-rose-100 px-3.5 py-1.5 text-[0.72rem] font-bold uppercase tracking-wider text-shehealy-rose-text border border-white">
              <Sparkles className="h-3 w-3 text-shehealy-rose-text shrink-0" /> Interactive Tool
            </span>
            <h2 className="mt-5 font-display text-3xl font-semibold leading-tight text-shehealy-ink sm:text-4xl">
              Your Well-being & Growth Wheel
            </h2>
            <p className="mt-4 text-sm text-shehealy-muted">
              Select any area of the wheel below to evaluate your current state, receive immediate, personalized 
              feedback, and get a small actionable wellness step you can practice today.
            </p>
          </div>

          <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] items-center">
            {/* Left side: The Interactive Wheel Visual */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-80 h-80 rounded-full border border-white/60 bg-white/40 p-4 shadow-inner flex items-center justify-center">
                {/* Dynamic light glowing aura reflecting the selected quadrant */}
                <div className={`absolute inset-4 rounded-full blur-xl transition-all duration-700 opacity-25 ${
                  selectedDimension === 'selfWorth' ? 'bg-shehealy-rose-200' :
                  selectedDimension === 'resilience' ? 'bg-yellow-200' :
                  selectedDimension === 'energy' ? 'bg-purple-200' :
                  'bg-rose-200'
                }`} />

                {/* Top-Right Quadrant: Self-Worth */}
                <button
                  type="button"
                  onClick={() => setSelectedDimension('selfWorth')}
                  className={`absolute top-4 right-4 w-[136px] h-[136px] rounded-tr-full flex flex-col items-center justify-center p-3 border transition-all duration-350 cursor-pointer group ${
                    selectedDimension === 'selfWorth'
                      ? 'bg-shehealy-rose-soft/95 border-shehealy-rose-text shadow-md shadow-shehealy-rose-text/10 scale-102 z-20'
                      : 'bg-white/70 hover:bg-white/90 border-white/60 hover:scale-101'
                  }`}
                >
                  <span className={`text-xs font-bold transition-colors ${selectedDimension === 'selfWorth' ? 'text-shehealy-rose-text' : 'text-shehealy-muted group-hover:text-shehealy-ink'}`}>
                    Self-Worth
                  </span>
                  <span className={`text-xl font-bold mt-1.5 px-2.5 py-0.5 rounded-full ${
                    selectedDimension === 'selfWorth' ? 'bg-shehealy-rose-200 text-shehealy-rose-text' : 'bg-shehealy-lilac-100 text-shehealy-muted'
                  }`}>
                    {wheelScores.selfWorth}/5
                  </span>
                </button>

                {/* Bottom-Right Quadrant: Transition Resilience */}
                <button
                  type="button"
                  onClick={() => setSelectedDimension('resilience')}
                  className={`absolute bottom-4 right-4 w-[136px] h-[136px] rounded-br-full flex flex-col items-center justify-center p-3 border transition-all duration-350 cursor-pointer group ${
                    selectedDimension === 'resilience'
                      ? 'bg-yellow-50/95 border-amber-600 shadow-md shadow-amber-600/10 scale-102 z-20'
                      : 'bg-white/70 hover:bg-white/90 border-white/60 hover:scale-101'
                  }`}
                >
                  <span className={`text-xs font-bold transition-colors ${selectedDimension === 'resilience' ? 'text-amber-700' : 'text-shehealy-muted group-hover:text-shehealy-ink'}`}>
                    Resilience
                  </span>
                  <span className={`text-xl font-bold mt-1.5 px-2.5 py-0.5 rounded-full ${
                    selectedDimension === 'resilience' ? 'bg-amber-100 text-amber-700' : 'bg-shehealy-lilac-100 text-shehealy-muted'
                  }`}>
                    {wheelScores.resilience}/5
                  </span>
                </button>

                {/* Bottom-Left Quadrant: Boundary & Energy Balance */}
                <button
                  type="button"
                  onClick={() => setSelectedDimension('energy')}
                  className={`absolute bottom-4 left-4 w-[136px] h-[136px] rounded-bl-full flex flex-col items-center justify-center p-3 border transition-all duration-350 cursor-pointer group ${
                    selectedDimension === 'energy'
                      ? 'bg-purple-50/95 border-purple-600 shadow-md shadow-purple-600/10 scale-102 z-20'
                      : 'bg-white/70 hover:bg-white/90 border-white/60 hover:scale-101'
                  }`}
                >
                  <span className={`text-xs font-bold transition-colors ${selectedDimension === 'energy' ? 'text-purple-700' : 'text-shehealy-muted group-hover:text-shehealy-ink'}`}>
                    Boundaries
                  </span>
                  <span className={`text-xl font-bold mt-1.5 px-2.5 py-0.5 rounded-full ${
                    selectedDimension === 'energy' ? 'bg-purple-100 text-purple-700' : 'bg-shehealy-lilac-100 text-shehealy-muted'
                  }`}>
                    {wheelScores.energy}/5
                  </span>
                </button>

                {/* Top-Left Quadrant: Emotional Harmony */}
                <button
                  type="button"
                  onClick={() => setSelectedDimension('harmony')}
                  className={`absolute top-4 left-4 w-[136px] h-[136px] rounded-tl-full flex flex-col items-center justify-center p-3 border transition-all duration-350 cursor-pointer group ${
                    selectedDimension === 'harmony'
                      ? 'bg-rose-50/95 border-rose-600 shadow-md shadow-rose-600/10 scale-102 z-20'
                      : 'bg-white/70 hover:bg-white/90 border-white/60 hover:scale-101'
                  }`}
                >
                  <span className={`text-xs font-bold transition-colors ${selectedDimension === 'harmony' ? 'text-rose-700' : 'text-shehealy-muted group-hover:text-shehealy-ink'}`}>
                    Harmony
                  </span>
                  <span className={`text-xl font-bold mt-1.5 px-2.5 py-0.5 rounded-full ${
                    selectedDimension === 'harmony' ? 'bg-rose-100 text-rose-700' : 'bg-shehealy-lilac-100 text-shehealy-muted'
                  }`}>
                    {wheelScores.harmony}/5
                  </span>
                </button>

                {/* Center Core: Average Score */}
                <div className="relative w-26 h-26 rounded-full bg-white border border-white/80 shadow-md flex flex-col items-center justify-center text-center p-2 z-30 select-none">
                  <span className="text-[0.62rem] font-bold uppercase tracking-wider text-shehealy-muted">
                    Growth Index
                  </span>
                  <span className="text-2xl font-black text-shehealy-ink mt-0.5">
                    {((wheelScores.selfWorth + wheelScores.resilience + wheelScores.energy + wheelScores.harmony) / 4).toFixed(1)}
                  </span>
                  <span className="text-lg mt-0.5 flex justify-center">
                    {(() => {
                      const avg = (wheelScores.selfWorth + wheelScores.resilience + wheelScores.energy + wheelScores.harmony) / 4;
                      if (avg <= 2.0) return <Sprout className="h-5 w-5 text-shehealy-lilac-400" />;
                      if (avg <= 3.8) return <Flower className="h-5 w-5 text-shehealy-rose-400" />;
                      return <Sparkles className="h-5 w-5 text-amber-400" />;
                    })()}
                  </span>
                </div>
              </div>
            </div>

            {/* Right side: Detailed Dimension Rating & Feedback Card */}
            <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-white/75 p-8 shadow-[0_15px_40px_rgba(138,95,124,0.05)] backdrop-blur-xl md:p-10 min-h-[440px] flex flex-col justify-between">
              <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-yellow-100/20 blur-3xl" />
              <div className="absolute -left-20 -bottom-20 h-56 w-56 rounded-full bg-shehealy-rose-100/20 blur-3xl" />

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedDimension}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3 }}
                  className="relative z-10 flex flex-col h-full flex-1"
                >
                  {/* Header */}
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-shehealy-rose-100 flex items-center justify-center text-shehealy-rose-text">
                      {dimensionsDb[selectedDimension].icon}
                    </div>
                    <div>
                      <span className="text-[0.65rem] font-bold uppercase tracking-widest text-shehealy-muted">Dimension Details</span>
                      <h3 className="font-display text-lg font-bold text-shehealy-ink">
                        {dimensionsDb[selectedDimension].title}
                      </h3>
                    </div>
                  </div>

                  {/* Question */}
                  <p className="mt-5 text-sm font-semibold text-shehealy-ink leading-relaxed">
                    {dimensionsDb[selectedDimension].question}
                  </p>
                  <p className="mt-1 text-xs text-shehealy-muted italic leading-relaxed">
                    {dimensionsDb[selectedDimension].subTitle}
                  </p>

                  {/* Rating Selector */}
                  <div className="mt-6">
                    <span className="text-[0.65rem] font-bold uppercase tracking-wider text-shehealy-muted">Select Rating Score</span>
                    <div className="flex justify-between items-center gap-2 mt-2">
                      {[1, 2, 3, 4, 5].map((score) => {
                        const active = wheelScores[selectedDimension] === score;
                        return (
                          <button
                            key={score}
                            type="button"
                            onClick={() => {
                              setWheelScores((prev) => ({ ...prev, [selectedDimension]: score }));
                            }}
                            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-black transition-all cursor-pointer border ${
                              active
                                ? 'bg-shehealy-rose-text text-white border-shehealy-rose-text shadow-sm scale-105 shadow-shehealy-rose-text/10'
                                : 'bg-white/60 hover:bg-white text-shehealy-muted hover:text-shehealy-ink border-white/80'
                            }`}
                          >
                            {score}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-[0.62rem] text-shehealy-muted mt-1 px-1 font-semibold">
                      <span>Drained / Low</span>
                      <span>Thriving / High</span>
                    </div>
                  </div>

                  {/* Feedback display */}
                  <div className="mt-6 border-t border-shehealy-line-soft pt-5 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[0.65rem] font-bold uppercase tracking-wider text-shehealy-rose-text">Assessment Feedback</span>
                      <p className="text-xs text-shehealy-ink leading-relaxed mt-1.5 font-medium">
                        {dimensionsDb[selectedDimension].feedback[wheelScores[selectedDimension]].text}
                      </p>

                      <div className="mt-3.5 bg-yellow-50/70 border border-yellow-100 rounded-xl p-3 text-[0.72rem] text-amber-800 leading-relaxed">
                        <span className="font-bold">Daily Practice Step: </span>
                        {dimensionsDb[selectedDimension].feedback[wheelScores[selectedDimension]].action}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-2 items-center text-[0.72rem]">
                      <span className="font-bold text-shehealy-muted">Recommended:</span>
                      {dimensionsDb[selectedDimension].feedback[wheelScores[selectedDimension]].services.map((srv) => (
                        <span key={srv} className="bg-shehealy-rose-100 text-shehealy-rose-text px-2.5 py-0.5 rounded-full font-bold">
                          {srv}
                        </span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* The 9 Sub-Services Growth Path */}
      <SectionReveal as="section" className="bg-[linear-gradient(180deg,#faf6fb_0%,#f5edf7_100%)] border-t border-b border-shehealy-line-soft px-6 py-24 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-7xl">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-[0.28em] text-shehealy-rose-text">
              Pillars of Growth
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.0] tracking-[-0.04em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Specialized Care Paths
            </h2>
            <p className="mt-5 text-base text-shehealy-muted">
              We guide you through every developmental and emotional checkpoint. Explore our sub-services grouped 
              into progressive wellness phases to find what matches your current season.
            </p>
          </div>

          {/* Three-Phase Columns */}
          <div className="grid gap-10 lg:grid-cols-3">
            {Object.entries(subServicesByPhase).map(([phaseKey, phase]) => {
              return (
                <div key={phaseKey} className="flex flex-col gap-6">
                  {/* Phase Title Card */}
                  <div className="rounded-[1.5rem] bg-white/40 border border-white/60 p-6">
                    <h3 className="font-display text-lg font-bold text-shehealy-ink">
                      {phase.phaseTitle}
                    </h3>
                    <p className="mt-2 text-xs text-shehealy-muted leading-relaxed">
                      {phase.phaseDesc}
                    </p>
                  </div>

                  {/* Services in Phase */}
                  {phase.services.map((service) => {
                    return (
                      <motion.div
                        key={service.id}
                        variants={cardVariants}
                        whileHover="hover"
                        className="flex flex-col justify-between rounded-[2rem] border border-white/60 bg-white/80 p-8 shadow-sm hover:border-shehealy-rose-300 hover:shadow-md backdrop-blur-md transition-all duration-350"
                      >
                        <div>
                          {/* Icon Circle */}
                          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-shehealy-rose-100 text-shehealy-rose-text">
                            {service.icon}
                          </div>

                          <h4 className="mt-6 font-display text-lg font-semibold tracking-tight text-shehealy-ink">
                            {service.title}
                          </h4>

                          <p className="mt-3 text-[0.95rem] leading-relaxed text-shehealy-muted">
                            {service.description}
                          </p>

                          <div className="mt-6 space-y-2 border-t border-shehealy-line-soft pt-4 text-sm">
                            <div>
                              <span className="font-semibold text-shehealy-ink">Focus Area: </span>
                              <span className="text-shehealy-muted">{service.helpsWith}</span>
                            </div>
                            <div>
                              <span className="font-semibold text-shehealy-ink">Practice: </span>
                              <span className="text-shehealy-muted">{service.practice}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-8 pt-2">
                          <Link
                            href="/auth?next=/healie/healers&type=healie"
                            className="inline-flex items-center gap-1 text-sm font-bold uppercase tracking-wider text-shehealy-rose-text hover:text-shehealy-rose-text/85 transition"
                          >
                            <span>Consult Specialist</span>
                            <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                              <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </Link>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              );
            })}
          </div>

        </div>
      </SectionReveal>

      {/* Wellness Assessment Banner */}
      <SectionReveal as="section" className="px-6 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white/60 p-8 shadow-[0_12px_30px_rgba(138,95,124,0.03)] backdrop-blur-md text-center">
            <div className="absolute inset-0 bg-gradient-to-r from-shehealy-rose-100/20 via-transparent to-shehealy-lilac-100/20" />
            <div className="relative">
              <h3 className="font-display text-xl font-bold text-shehealy-ink">
                Take a Gentle Self-Reflection Assessment
              </h3>
              <p className="mt-2 text-sm text-shehealy-muted max-w-xl mx-auto">
                Not sure where to begin your growth journey? Take our private, self-guided check-in 
                to evaluate your self-care needs, balance, and stress levels.
              </p>
              <div className="mt-5">
                <Link
                  href="/auth?next=/healie/assessments&type=healie"
                  className="inline-flex items-center gap-2 rounded-full bg-shehealy-rose-text px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-md hover:shadow-lg shadow-shehealy-rose-text/25 transition-all cursor-pointer"
                >
                  Start Assessment
                  <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Eiva AI Chat Highlight */}
      <SectionReveal as="section" className="bg-white/40 border-t border-shehealy-line-soft px-6 py-24 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-[#fcf9fd]/90 p-8 shadow-[0_20px_50px_rgba(138,95,124,0.03)] md:p-12 lg:p-16">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(253,239,247,0.7),transparent_40%)]" />
            <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-rose-100 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-shehealy-rose-text border border-white">
                  <Sparkles className="h-3 w-3 text-shehealy-rose-text shrink-0" /> AI Assistant
                </span>
                
                <h2 className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-shehealy-ink sm:text-4xl">
                  Talk with Eiva for immediate support
                </h2>
                
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  If you need a quiet conversation to sort out your thoughts, Eiva is available 24/7. She can guide 
                  you through intentional reflection prompts, help navigate acute moments of self-criticism, or offer 
                  grounding micro-practices to center yourself.
                </p>
                
                <div className="mt-8">
                  <Link
                    href="/eiva-session"
                    className="rounded-full bg-shehealy-rose-text px-6 py-3 text-sm font-semibold text-white shadow-md hover:shadow-lg shadow-shehealy-rose-text/25 transition cursor-pointer"
                  >
                    Chat with Eiva
                  </Link>
                </div>
              </div>

              {/* Chat Simulation Area */}
              <div className="flex justify-center lg:justify-end">
                <div className="relative h-60 w-60 rounded-full bg-[radial-gradient(circle,#faeef5,transparent_70%)] flex items-center justify-center">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    whileHover={{ scale: 1.06, rotate: -4 }}
                    className="h-44 w-44 rounded-full bg-white flex items-center justify-center shadow-md border border-white/80 cursor-pointer"
                  >
                    <svg className="h-16 w-16 text-shehealy-rose-text/75" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </motion.div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </SectionReveal>

      {/* Lifeline and Crisis Support Section */}
      <SectionReveal id="crisis-support" as="section" className="border-t border-shehealy-line-soft bg-shehealy-rose-soft/20 px-6 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <h2 className="font-display text-2xl font-bold text-shehealy-rose-text">
            Immediate Crisis Support
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-shehealy-muted max-w-2xl mx-auto">
            SheHealy provides support and growth coaching, but we are not an emergency service. 
            If you are experiencing severe distress or danger, please contact national lifelines immediately.
          </p>
          
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <motion.div
              whileHover={{ y: -5, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 350, damping: 18 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 transition-colors"
            >
              <h3 className="text-xs font-bold text-shehealy-ink uppercase tracking-wider">Tele-MANAS</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">14416</p>
              <p className="text-[0.68rem] font-semibold text-shehealy-muted mt-1">or 1800-891-4416</p>
              <p className="mt-2 text-xs text-shehealy-muted leading-relaxed">
                Govt. of India's 24/7 toll-free mental health helpline. Confidently private and multilingual.
              </p>
            </motion.div>
            
            <motion.div
              whileHover={{ y: -5, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 350, damping: 18 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 transition-colors"
            >
              <h3 className="text-xs font-bold text-shehealy-ink uppercase tracking-wider">Kiran Mental Health</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">1800-599-0019</p>
              <p className="mt-3 text-xs text-shehealy-muted leading-relaxed">
                24/7 free, confidential counselling helpline by the Ministry of Social Justice & Empowerment.
              </p>
            </motion.div>
            
            <motion.div
              whileHover={{ y: -5, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 350, damping: 18 }}
              className="rounded-2xl border border-shehealy-rose-border bg-white p-6 shadow-sm hover:border-shehealy-rose-300 transition-colors"
            >
              <h3 className="text-xs font-bold text-shehealy-ink uppercase tracking-wider">Vandrevala Foundation</h3>
              <p className="mt-3 text-lg font-black text-shehealy-rose-text">+91 9999 666 555</p>
              <p className="mt-3 text-xs text-shehealy-muted leading-relaxed">
                Free, multi-lingual 24/7 crisis counselling and psychiatric guidance helpline.
              </p>
            </motion.div>
          </div>
        </div>
      </SectionReveal>

      {/* Footer Disclaimer */}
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
