'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { Sparkles, User, Building, Brain, Moon, Activity, Users, Wind, Video, MapPin, Lightbulb, Calendar, Briefcase, Laptop, Shield, Stethoscope, Heart } from 'lucide-react';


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
  focusArea: string;
};

type Category = 'clinical-counseling' | 'corporate-wellness' | 'lifestyle-preventive';

export function WellnessProgramsPage() {
  // Tab State for Sub-services
  const [activeTab, setActiveTab] = useState<Category>('clinical-counseling');

  // Interactive Planner States
  const [plannerType, setPlannerType] = useState<'individual' | 'corporate'>('individual');
  
  // Individual Planner State
  const [individualGoals, setIndividualGoals] = useState<string[]>([]);
  const [deliveryFormat, setDeliveryFormat] = useState<string>('online');
  const [roadmapGenerated, setRoadmapGenerated] = useState(false);

  // Corporate Planner State
  const [teamSize, setTeamSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [corporateFocus, setCorporateFocus] = useState<string[]>([]);
  const [proposalGenerated, setProposalGenerated] = useState(false);

  const toggleIndividualGoal = (goal: string) => {
    setIndividualGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const toggleCorporateFocus = (focus: string) => {
    setCorporateFocus((prev) =>
      prev.includes(focus) ? prev.filter((f) => f !== focus) : [...prev, focus]
    );
  };

  // Sub-services categorized
  const categoriesData: Record<Category, { title: string; desc: string; services: SubService[] }> = {
    'clinical-counseling': {
      title: 'Clinical & Counseling Support',
      desc: 'One-to-one therapy and structured healing circles tailored to guide you through life stages or emotional challenges.',
      services: [
        {
          id: 'online-counseling',
          title: 'Online Counseling',
          description: 'Access secure, private, and professional video or voice therapy sessions from the comfort and privacy of your home.',
          helpsWith: 'Location constraints, scheduling flexibility, privacy comfort',
          focusArea: 'Convenient Virtual Emotional Support',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          ),
        },
        {
          id: 'in-person-counseling',
          title: 'In-Person Counseling',
          description: 'Experience face-to-face sessions in a quiet, containment-first clinical sanctuary designed to cultivate safety and focus.',
          helpsWith: 'Deep emotional processing, clinical presence, screen fatigue',
          focusArea: 'In-Clinic Empathetic Therapy',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          ),
        },
        {
          id: 'group-sessions',
          title: 'Group Sessions',
          description: 'Share and heal in facilitator-guided group circles. Connect with peers navigating similar life chapters and build mutual resonance.',
          helpsWith: 'Isolation, shared struggles, community belonging',
          focusArea: 'Facilitated Peer Resonance Circles',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          ),
        },
      ],
    },
    'corporate-wellness': {
      title: 'Workplace & Organizational Wellness',
      desc: 'Expert-designed institutional strategies, mental hygiene workshops, and employee resource programs.',
      services: [
        {
          id: 'workplace-wellness',
          title: 'Workplace Wellness',
          description: 'Promote mental safety, stress reduction, and healthy communication dynamics within team departments.',
          helpsWith: 'Burnout culture, occupational stress, communication gaps',
          focusArea: 'Departmental Stress Diagnostics',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ),
        },
        {
          id: 'corporate-programs',
          title: 'Corporate Programs',
          description: 'End-to-end organizational wellness frameworks, mental health benefits consulting, and HR-partnered care pipelines.',
          helpsWith: 'Employee turnover, absenteeism, healthcare cost alignment',
          focusArea: 'Custom Enterprise Wellness Frameworks',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          ),
        },
        {
          id: 'health-workshops',
          title: 'Health Workshops',
          description: 'Interactive webinars and live seminars on ergonomics, mental wellness, habit design, and nutritional balance.',
          helpsWith: 'Sedentary stiffness, healthy daily habits, educational engagement',
          focusArea: 'Preventive Well-being Seminars',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          ),
        },
      ],
    },
    'lifestyle-preventive': {
      title: 'Preventive & Lifestyle Care',
      desc: 'Holistic lifestyle interventions, mind-body coordination, and developmental age support programs.',
      services: [
        {
          id: 'preventive-care',
          title: 'Preventive Care',
          description: 'Proactive lifestyle coaching, stress metrics tracking, and metabolic check-ins to halt issues before they arise.',
          helpsWith: 'Chronic fatigue, sub-clinical stress, hormonal shifts',
          focusArea: 'Proactive Health Optimization Plans',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ),
        },
        {
          id: 'mind-body-wellness',
          title: 'Mind-Body Wellness',
          description: 'Somatic integration, yoga fundamentals, breath mechanics, and mindfulness routines for nervous system balance.',
          helpsWith: 'Chronic physical tension, somatic dissociation, mental exhaustion',
          focusArea: 'Nervous System Somatic Reset',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m11.314 11.314l.707.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          ),
        },
        {
          id: 'senior-support',
          title: 'Senior Support',
          description: 'Gentle mobility guidance, mental exercises, and social interaction circles tailored for post-retirement transitions.',
          helpsWith: 'Transitions of aging, loneliness, physical agility declines',
          focusArea: 'Active Aging & Social Connection',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          ),
        },
        {
          id: 'youth-programs',
          title: 'Youth Programs',
          description: 'Self-worth modules, coping strategies for academic pressure, and healthy relationship foundations for adolescents.',
          helpsWith: 'Teen anxiety, social media stress, identity transitions',
          focusArea: 'Youth Emotional Resilience Tools',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          ),
        },
      ],
    },
  };

  // Dynamic Generator Results for Individual Roadmap
  const getRoadmapWeekPlan = (goals: string[]) => {
    const defaultGoals = ['stress', 'sleep'];
    const activeGoals = goals.length > 0 ? goals : defaultGoals;

    const plans: Record<string, { week1: string; week2: string; week3: string; week4: string }> = {
      stress: {
        week1: 'Somatic grounding: Practice 3 minutes of 5-4-3-2-1 sensory mapping each morning.',
        week2: 'Breathing pauses: Do a 4-7-8 calming breath sequence when changing workspaces.',
        week3: 'Boundary setting: Block out 1 hour of un-notified focus or rest time in your day.',
        week4: 'Stress check-in: Complete a weekly biofeedback reflection journal.',
      },
      sleep: {
        week1: 'Light hygiene: Get 10 minutes of indirect sunlight within an hour of waking.',
        week2: 'Wind-down trigger: Set a 9:00 PM digital screen boundary; substitute with reading.',
        week3: 'Somatic release: Try a 10-minute Non-Sleep Deep Rest (NSDR) audio before bed.',
        week4: 'Rhythm log: Maintain consistent wake times within a 30-minute window.',
      },
      habits: {
        week1: 'Hydration reset: Drink a glass of warm water immediately upon waking.',
        week2: 'Desk mobility: Take a 3-minute desk posture stretch every 2 hours.',
        week3: 'Nature walk: Spend 15 minutes walking outdoors without check-in distractions.',
        week4: 'Active check: Refine screen boundaries to include 20 minutes of movement.',
      },
      support: {
        week1: 'Safe connection: Reach out to a family member or friend for a judgment-free chat.',
        week2: 'Reflective listening: Practice listening to a peer without giving immediate advice.',
        week3: 'Support structure: Attend a virtual community circle or educational workshop.',
        week4: 'Connection diary: Log moments of healthy support shared throughout the week.',
      },
      mindbody: {
        week1: 'Breath awareness: Follow your breath flow for 2 minutes twice a day.',
        week2: 'Gentle alignment: Practice 5 minutes of basic yoga stretches after sitting.',
        week3: 'Somatic check: Close your eyes and identify areas of physical tension.',
        week4: 'Integration check-in: Map physical sensations to your emotional state.',
      },
    };

    // Merge active goals plans dynamically
    const week1 = plans[activeGoals[0]]?.week1 || plans.stress.week1;
    const week2 = plans[activeGoals[1 % activeGoals.length]]?.week2 || plans.stress.week2;
    const week3 = plans[activeGoals[2 % activeGoals.length]]?.week3 || plans.sleep.week3;
    const week4 = plans[activeGoals[3 % activeGoals.length]]?.week4 || plans.sleep.week4;

    return { week1, week2, week3, week4 };
  };

  // Dynamic Generator Results for Corporate Proposal
  const getCorporateEstimation = (size: 'small' | 'medium' | 'large', focus: string[]) => {
    const details = {
      small: {
        frequency: 'Bi-weekly',
        format: 'Live interactive virtual workshops & Slack-integrated check-ins',
        features: ['1 department workshop per month', 'Access to Eiva AI wellness logs', 'Dedicated HR-consulting support (1 hr/mo)'],
        headline: 'Agile Team Wellness Package',
      },
      medium: {
        frequency: 'Weekly',
        format: 'Hybrid (1 in-person seminar/quarter + weekly virtual mind-body sessions)',
        features: ['2 wellness webinars per month', 'Individual healie accounts with doctor-matching benefits', 'Custom internal health resource dashboard', 'HR department diagnostics (quarterly)'],
        headline: 'Growth Company Well-Being Plan',
      },
      large: {
        frequency: 'Continuous / Multi-tier',
        format: 'On-demand hybrid structures, custom corporate clinics, & structured peer circles',
        features: ['Dedicated enterprise account directors', 'On-site yoga & posture workshops (monthly)', 'Unlimited Eiva AI logins + subsidized doctor consultations', 'Executive health check-up metrics & audits'],
        headline: 'Enterprise Wellness Framework',
      },
    };

    const activeDetails = details[size];
    return {
      ...activeDetails,
      selectedFocus: focus.length > 0 ? focus : ['Workplace Stress', 'Mindfulness Integration'],
    };
  };

  const activeRoadmap = getRoadmapWeekPlan(individualGoals);
  const activeCorporateProposal = getCorporateEstimation(teamSize, corporateFocus);

  return (
    <div className="min-h-screen text-shehealy-ink">
      {/* Hero Section */}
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
            currentPath="/services/wellness-programs"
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
                Preventive & Holistic Care
              </motion.div>

              <motion.p
                variants={heroItemVariants}
                className="mb-5 mt-6 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500"
              >
                Proactive. Integrated. Life-Centric.
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.05em] sm:text-5xl lg:text-7xl"
              >
                Wellness Programs
              </motion.h1>

              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                True mental and physical well-being begins before distress sets in. Discover our 
                comprehensive, doctor-backed wellness modules, customized roadmaps, and workplace solutions 
                designed to cultivate resilience, support transitions, and optimize daily health.
              </motion.p>

              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)] hover:-translate-y-0.5"
                >
                  Join a Wellness Circle
                </Link>
                <Link
                  href="#wellness-planner"
                  className="rounded-full border border-white/75 bg-white/40 px-6 py-3 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white/60 hover:text-shehealy-lilac-600 hover:-translate-y-0.5"
                >
                  Try Wellness Planner
                </Link>
              </motion.div>
            </motion.div>

            {/* Right Zen Visual Frame */}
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
              {/* Teardrop frame */}
              <div className="relative aspect-square w-full overflow-hidden rounded-tr-[7rem] rounded-bl-[7rem] rounded-tl-[2rem] rounded-br-[2rem] border border-white/60 bg-white/30 p-4 shadow-[0_20px_50px_rgba(109,87,146,0.12)] backdrop-blur-md">
                <div className="absolute inset-0 bg-gradient-to-tr from-shehealy-rose-100/30 to-shehealy-lilac-200/20" />
                <div className="relative h-full w-full overflow-hidden rounded-tr-[6.5rem] rounded-bl-[6.5rem] rounded-tl-[1.5rem] rounded-br-[1.5rem]">
                  <Image
                    src="/images/services/wellness-programs-hero.png"
                    alt="Tranquil illustration of a woman meditating, surrounded by calming lilac and rose leafy patterns representing preventive health and mental wellness"
                    fill
                    priority
                    className="object-cover"
                    sizes="(min-width: 1024px) 40vw, 85vw"
                  />
                </div>
              </div>

              {/* Floating breathing decorative blobs */}
              <motion.div
                animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0.9, 0.5] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -right-4 top-1/3 h-8 w-8 rounded-full bg-shehealy-lilac-300/40 blur-sm border border-shehealy-lilac-300/60"
              />
              <motion.div
                animate={{ scale: [1.15, 0.9, 1.15], opacity: [0.6, 0.3, 0.6] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -left-6 bottom-1/3 h-12 w-12 rounded-full bg-shehealy-rose-300/30 blur-sm border border-shehealy-rose-300/50"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Wellness Planner Widget */}
      <SectionReveal id="wellness-planner" as="section" className="px-6 py-20 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-[2.5rem] border border-white/60 bg-white/60 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.06)] backdrop-blur-xl md:p-12">
            
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500 border border-white">
                <Sparkles className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> Interactive Simulator
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-shehealy-ink sm:text-4xl">
                The Personal & Corporate Wellness Planner
              </h2>
              <p className="mt-3 text-sm text-shehealy-muted">
                Design a custom road-map for yourself or estimate program logistics for your team. Choose a path below to begin.
              </p>
            </div>

            {/* Selector Toggle */}
            <div className="flex justify-center mb-10">
              <div className="inline-flex rounded-full border border-white/80 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setPlannerType('individual');
                    setRoadmapGenerated(false);
                  }}
                  className={`rounded-full px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                    plannerType === 'individual'
                      ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                      : 'text-shehealy-muted hover:text-shehealy-ink'
                  }`}
                >
                  <User className="h-3.5 w-3.5 shrink-0" /> Individual Roadmap
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlannerType('corporate');
                    setProposalGenerated(false);
                  }}
                  className={`rounded-full px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                    plannerType === 'corporate'
                      ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                      : 'text-shehealy-muted hover:text-shehealy-ink'
                  }`}
                >
                  <Building className="h-3.5 w-3.5 shrink-0" /> Corporate Team Plan
                </button>
              </div>
            </div>

            {/* Form Panels */}
            <div className="min-h-[350px]">
              <AnimatePresence mode="wait">
                {plannerType === 'individual' ? (
                  <motion.div
                    key="individual-panel"
                    initial={{ opacity: 0, x: -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 15 }}
                    transition={{ duration: 0.3 }}
                    className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]"
                  >
                    {/* Left - Selections */}
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-shehealy-ink mb-3">
                          1. Select Your Health & Wellness Goals
                        </h3>
                        <p className="text-xs text-shehealy-muted mb-4">Select all objectives you wish to prioritize:</p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {[
                            { id: 'stress', label: 'Reduce Daily Stress', desc: 'Lower cortisol and calm thoughts', icon: Brain },
                            { id: 'sleep', label: 'Improve Sleep Quality', desc: 'Restful nightly routine design', icon: Moon },
                            { id: 'habits', label: 'Build Active Habits', desc: 'Integrate physical mobility & posture', icon: Activity },
                            { id: 'support', label: 'Connect with Peers', desc: 'Share in supportive spaces', icon: Users },
                            { id: 'mindbody', label: 'Somatic Integration', desc: 'Connect body and mind tension', icon: Wind },
                          ].map((goal) => {
                            const isSelected = individualGoals.includes(goal.id);
                            const GoalIcon = goal.icon;
                            return (
                              <button
                                key={goal.id}
                                type="button"
                                onClick={() => toggleIndividualGoal(goal.id)}
                                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-white border-shehealy-lilac-300 shadow-md shadow-shehealy-lilac-200/40'
                                    : 'bg-white/30 border-white/50 hover:bg-white/50'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 text-xs font-bold text-shehealy-ink">
                                  <GoalIcon className="h-3.5 w-3.5 text-shehealy-lilac-500 shrink-0" />
                                  {goal.label}
                                </span>
                                <span className="block text-[0.68rem] text-shehealy-muted mt-1 leading-normal pl-5">{goal.desc}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-shehealy-ink mb-3">
                          2. Choose Preferred Delivery Format
                        </h3>
                        <div className="flex flex-wrap gap-3">
                          {[
                            { id: 'online', label: 'Online video counseling', icon: Video },
                            { id: 'inperson', label: 'In-person clinical visits', icon: MapPin },
                            { id: 'group', label: 'Facilitated group sessions', icon: Users },
                          ].map((format) => {
                            const FormatIcon = format.icon;
                            return (
                              <button
                                key={format.id}
                                type="button"
                                onClick={() => setDeliveryFormat(format.id)}
                                className={`px-4 py-2.5 rounded-full text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                                  deliveryFormat === format.id
                                    ? 'bg-shehealy-lilac-500 text-white border-shehealy-lilac-500 shadow-sm'
                                    : 'bg-white/30 border-white/50 text-shehealy-muted hover:bg-white/50'
                                }`}
                              >
                                <FormatIcon className="h-3.5 w-3.5 shrink-0" />
                                {format.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-4">
                        <button
                          type="button"
                          onClick={() => setRoadmapGenerated(true)}
                          className="w-full sm:w-auto rounded-full bg-shehealy-lilac-500 px-8 py-3.5 text-sm font-semibold text-white shadow-md shadow-shehealy-lilac-200/50 hover:bg-shehealy-lilac-600 transition cursor-pointer"
                        >
                          Generate Wellness Roadmap
                        </button>
                      </div>
                    </div>

                    {/* Right - Roadmap output */}
                    <div className="border border-white/70 bg-white/40 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[350px]">
                      {roadmapGenerated ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="h-full flex flex-col justify-between space-y-5"
                        >
                          <div>
                            <div className="flex justify-between items-center pb-3 border-b border-shehealy-line-soft">
                              <span className="text-xs font-bold uppercase tracking-wider text-shehealy-ink">Your 4-Week Roadmap</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setRoadmapGenerated(false);
                                  setIndividualGoals([]);
                                }}
                                className="text-[0.68rem] text-shehealy-lilac-500 font-bold hover:underline"
                              >
                                Reset
                              </button>
                            </div>

                            <div className="mt-4 space-y-3.5 text-xs">
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Week 1: Foundations</span>
                                <p className="text-shehealy-muted mt-1 leading-relaxed">{activeRoadmap.week1}</p>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Week 2: Habit Building</span>
                                <p className="text-shehealy-muted mt-1 leading-relaxed">{activeRoadmap.week2}</p>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Week 3: Somatic Focus</span>
                                <p className="text-shehealy-muted mt-1 leading-relaxed">{activeRoadmap.week3}</p>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Week 4: Integration</span>
                                <p className="text-shehealy-muted mt-1 leading-relaxed">{activeRoadmap.week4}</p>
                              </div>
                            </div>
                          </div>

                          <div className="pt-4 border-t border-shehealy-line-soft space-y-4">
                            <div className="p-3 bg-shehealy-lilac-50/70 border border-shehealy-lilac-100 rounded-xl text-[0.68rem] leading-relaxed text-shehealy-muted flex items-start gap-1.5">
                              <Lightbulb className="h-4 w-4 text-shehealy-lilac-500 shrink-0 mt-0.5" />
                              <span>
                                <strong>Suggested Next Step:</strong> Try our guided assessments to dive deeper or schedule a consultation for <strong>{deliveryFormat === 'online' ? 'Online Counseling' : deliveryFormat === 'inperson' ? 'In-Person Counseling' : 'Group Sessions'}</strong> to review this roadmap with a professional.
                              </span>
                            </div>
                            <Link
                              href="/auth?next=/healie/assessments&type=healie"
                              className="block text-center rounded-full bg-shehealy-lilac-500 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-shehealy-lilac-600 transition"
                            >
                              Consult a Wellness Doctor
                            </Link>
                          </div>
                        </motion.div>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                          <Calendar className="h-10 w-10 text-shehealy-lilac-400 mx-auto" />
                          <h4 className="text-sm font-bold text-shehealy-ink">Roadmap Ready</h4>
                          <p className="text-xs text-shehealy-muted max-w-[240px]">
                            Select your health goals and format on the left, then click generate to establish your personalized 4-week roadmap.
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="corporate-panel"
                    initial={{ opacity: 0, x: 15 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -15 }}
                    transition={{ duration: 0.3 }}
                    className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]"
                  >
                    {/* Left - Corporate settings */}
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-shehealy-ink mb-3">
                          1. Select Team Size
                        </h3>
                        <div className="flex gap-3">
                          {[
                            { id: 'small', label: 'Small (<50)', desc: 'Agile startups/teams', icon: User },
                            { id: 'medium', label: 'Medium (50-200)', desc: 'Growing companies', icon: Users },
                            { id: 'large', label: 'Large (200+)', desc: 'Enterprises & corporates', icon: Building },
                          ].map((size) => {
                            const SizeIcon = size.icon;
                            return (
                              <button
                                key={size.id}
                                type="button"
                                onClick={() => {
                                  setTeamSize(size.id as 'small' | 'medium' | 'large');
                                  setProposalGenerated(false);
                                }}
                                className={`flex-1 text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                  teamSize === size.id
                                    ? 'bg-white border-shehealy-lilac-300 shadow-md shadow-shehealy-lilac-200/40'
                                    : 'bg-white/30 border-white/50 hover:bg-white/50'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 text-xs font-bold text-shehealy-ink">
                                  <SizeIcon className="h-3.5 w-3.5 text-shehealy-lilac-500 shrink-0" />
                                  {size.label}
                                </span>
                                <span className="block text-[0.62rem] text-shehealy-muted mt-0.5 leading-normal pl-5">{size.desc}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-shehealy-ink mb-3">
                          2. Select Desired Wellness Focus
                        </h3>
                        <p className="text-xs text-shehealy-muted mb-4">Select topics matching your team priorities:</p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {[
                            { id: 'burnout', label: 'Burnout & Stress relief', desc: 'Manage overwork triggers', icon: Briefcase },
                            { id: 'ergonomics', label: 'Desk Yoga & Ergonomics', desc: 'Prevent physical back/neck strain', icon: Laptop },
                            { id: 'hygiene', label: 'Mental Hygiene & Focus', desc: 'Cultivate focus and boundaries', icon: Brain },
                            { id: 'leadership', label: 'Empathy in Leadership', desc: 'Support managerial healthy cultures', icon: Shield },
                          ].map((focus) => {
                            const isSelected = corporateFocus.includes(focus.id);
                            const FocusIcon = focus.icon;
                            return (
                              <button
                                key={focus.id}
                                type="button"
                                onClick={() => toggleCorporateFocus(focus.id)}
                                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-white border-shehealy-lilac-300 shadow-md shadow-shehealy-lilac-200/40'
                                    : 'bg-white/30 border-white/50 hover:bg-white/50'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 text-xs font-bold text-shehealy-ink">
                                  <FocusIcon className="h-3.5 w-3.5 text-shehealy-lilac-500 shrink-0" />
                                  {focus.label}
                                </span>
                                <span className="block text-[0.68rem] text-shehealy-muted mt-1 leading-normal pl-5">{focus.desc}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-4">
                        <button
                          type="button"
                          onClick={() => setProposalGenerated(true)}
                          className="w-full sm:w-auto rounded-full bg-shehealy-lilac-500 px-8 py-3.5 text-sm font-semibold text-white shadow-md shadow-shehealy-lilac-200/50 hover:bg-shehealy-lilac-600 transition cursor-pointer"
                        >
                          Estimate Team Program
                        </button>
                      </div>
                    </div>

                    {/* Right - Corporate proposal Output */}
                    <div className="border border-white/70 bg-white/40 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[350px]">
                      {proposalGenerated ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="h-full flex flex-col justify-between space-y-4"
                        >
                          <div>
                            <div className="flex justify-between items-center pb-3 border-b border-shehealy-line-soft">
                              <span className="text-xs font-bold uppercase tracking-wider text-shehealy-ink">Estimated Team Proposal</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setProposalGenerated(false);
                                  setCorporateFocus([]);
                                }}
                                className="text-[0.68rem] text-shehealy-lilac-500 font-bold hover:underline"
                              >
                                Reset
                              </button>
                            </div>

                            <div className="mt-4 space-y-3.5 text-xs">
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Program Tier</span>
                                <span className="text-shehealy-ink font-semibold mt-0.5 block">{activeCorporateProposal.headline}</span>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Recommended Session Frequency</span>
                                <span className="text-shehealy-muted mt-0.5 block">{activeCorporateProposal.frequency} sessions</span>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Delivery Format Suggestion</span>
                                <span className="text-shehealy-muted mt-0.5 block">{activeCorporateProposal.format}</span>
                              </div>
                              <div>
                                <span className="font-bold text-shehealy-lilac-500 block">Included Features</span>
                                <ul className="list-disc pl-4 mt-1 space-y-1 text-shehealy-muted">
                                  {activeCorporateProposal.features.map((feat, i) => (
                                    <li key={i}>{feat}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>

                          <div className="pt-4 border-t border-shehealy-line-soft space-y-3">
                            <p className="text-[0.62rem] leading-normal text-shehealy-muted">
                              *Estimates are for planning purposes. We draft custom contracts based on specific health benefits structures.
                            </p>
                            <Link
                              href="/auth?next=/healie/assessments&type=healie"
                              className="block text-center rounded-full bg-shehealy-lilac-500 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-shehealy-lilac-600 transition"
                            >
                              Request Custom Pitch & Deck
                            </Link>
                          </div>
                        </motion.div>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                          <Building className="h-10 w-10 text-shehealy-lilac-400 mx-auto" />
                          <h4 className="text-sm font-bold text-shehealy-ink">Proposal Ready</h4>
                          <p className="text-xs text-shehealy-muted max-w-[240px]">
                            Select your company team size and wellness goals on the left, then click estimate to generate a logistics proposal summary.
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            
            <p className="text-[0.62rem] text-center text-shehealy-muted mt-6 font-light flex items-center justify-center gap-1">
              <Shield className="h-3.5 w-3.5 text-shehealy-lilac-400 shrink-0" /> Confidential & Secure. Group and corporate consultations comply with local healthcare privacy guidelines.
            </p>
          </div>
        </div>
      </SectionReveal>

      {/* Sub-Services Pillars Section */}
      <SectionReveal as="section" className="bg-[linear-gradient(180deg,#fbf8ff_0%,#f6f0fb_100%)] px-6 py-28 sm:px-8 lg:px-10 lg:py-36">
        <div className="mx-auto max-w-7xl">
          
          {/* Header Description */}
          <div className="text-center max-w-3xl mx-auto mb-14">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Pillars of Well-Being
            </p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Holistic Wellness Services
            </h2>
            <p className="mt-5 text-base text-shehealy-muted">
              Choose the program delivery style that fits your life. Explore our clinical counseling options, 
              workplace programs, and preventive lifestyle modules designed for lasting resilience.
            </p>
          </div>

          {/* Interactive Navigation Tabs */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex rounded-full border border-white/80 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveTab('clinical-counseling')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'clinical-counseling'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Stethoscope className="h-3.5 w-3.5 shrink-0" /> Counseling & Circles
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('corporate-wellness')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'corporate-wellness'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Building className="h-3.5 w-3.5 shrink-0" /> Corporate & Teams
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lifestyle-preventive')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'lifestyle-preventive'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Heart className="h-3.5 w-3.5 shrink-0" /> Lifestyle & Prevention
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

                        {/* Actionable Details */}
                        <div className="mt-6 space-y-2.5 border-t border-shehealy-line-soft pt-4 text-sm">
                          <div>
                            <span className="font-semibold text-shehealy-ink">Helps with: </span>
                            <span className="text-shehealy-muted">{service.helpsWith}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-shehealy-ink">Focus Area: </span>
                            <span className="text-shehealy-muted">{service.focusArea}</span>
                          </div>
                        </div>
                      </div>

                      {/* CTA */}
                      <div className="mt-8 pt-2">
                        <Link
                          href="/auth?next=/healie/healers&type=healie"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-shehealy-lilac-500 hover:text-shehealy-lilac-600 transition"
                        >
                          <span>Begin Wellness Program</span>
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

      {/* Guided Self-Assessment CTA Banner */}
      <SectionReveal as="section" className="px-6 py-16 sm:px-8 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white/50 p-8 shadow-[0_12px_30px_rgba(109,87,146,0.04)] backdrop-blur-md text-center">
            <div className="absolute inset-0 bg-gradient-to-r from-shehealy-rose-100/10 via-transparent to-shehealy-lilac-100/10" />
            <div className="relative">
              <h3 className="font-display text-xl font-bold text-shehealy-ink">
                Unsure which wellness program matches your timeline?
              </h3>
              <p className="mt-2 text-sm text-shehealy-muted max-w-xl mx-auto">
                Take our gentle, confidential questionnaire to map your physical and mental stress indicators. 
                We will suggest the best personalized wellness plans and connect you with matching doctors.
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

      {/* Eiva AI Chat Highlight */}
      <SectionReveal as="section" className="bg-white/40 border-t border-shehealy-line-soft px-6 py-24 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[2.5rem] border border-white bg-[#fbf9ff]/90 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.04)] md:p-12 lg:p-16">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(238,228,255,0.6),transparent_40%)]" />
            <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500">
                  <Sparkles className="h-3 w-3 text-shehealy-lilac-500 shrink-0" /> AI Companion
                </span>
                <h2 className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-shehealy-ink sm:text-4xl">
                  Try Eiva: Interactive Wellness & Habit Coaching
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  Need a daily stretch reminder, a quick breathing focus session, or support tracking your sleep patterns? 
                  Eiva is available 24/7 to lead mindfulness check-ins, keep you accountable to your roadmap goals, and 
                  help you transition smoothly to professional health consultations.
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link
                    href="/eiva-session"
                    className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600"
                  >
                    Chat with Eiva AI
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

      {/* Supportive Disclaimer */}
      <section className="bg-white border-t border-shehealy-line-soft px-6 py-12 text-center text-xs text-shehealy-muted font-light">
        <div className="mx-auto max-w-4xl">
          <p className="leading-relaxed">
            <strong>Disclaimer:</strong> SheHealy provides digital supportive care, wellness plans, educational tools, and access 
            to independent, certified healthcare professionals. SheHealy does not provide clinical diagnoses, 
            prescribe medications, or replace regular in-person medical/psychiatric evaluations. If you are experiencing a medical or mental health emergency, please seek immediate crisis services.
          </p>
        </div>
      </section>

      <MinimalFooter />
    </div>
  );
}
