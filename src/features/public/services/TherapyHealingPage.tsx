'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Waves, Bird, CloudRain, Wind, Music, Brain, Activity, LifeBuoy, Sparkles } from 'lucide-react';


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

type Category = 'evidence-based' | 'healing-recovery' | 'grief-regulation';

// Sound Channels
type SoundChannel = 'waves' | 'birds' | 'rain' | 'wind' | 'music';

interface ChannelState {
  enabled: boolean;
  volume: number; // 0 to 1
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  glowClass: string;
}

export function TherapyHealingPage() {
  // Tab State for Sub-services
  const [activeTab, setActiveTab] = useState<Category>('evidence-based');

  // Master Audio State
  const [isPlaying, setIsPlaying] = useState(false);

  // Channels State
  const [channels, setChannels] = useState<Record<SoundChannel, ChannelState>>({
    waves: { enabled: true, volume: 0.5, label: 'Beach Waves', icon: Waves, colorClass: 'from-blue-400 to-sky-500', glowClass: 'shadow-[0_0_20px_rgba(56,189,248,0.3)]' },
    birds: { enabled: false, volume: 0.4, label: 'Birds Chirping', icon: Bird, colorClass: 'from-emerald-400 to-green-500', glowClass: 'shadow-[0_0_20px_rgba(52,211,153,0.3)]' },
    rain: { enabled: false, volume: 0.5, label: 'Summer Rain', icon: CloudRain, colorClass: 'from-teal-400 to-cyan-500', glowClass: 'shadow-[0_0_20px_rgba(45,212,191,0.3)]' },
    wind: { enabled: false, volume: 0.3, label: 'Whispering Wind', icon: Wind, colorClass: 'from-emerald-300 to-teal-400', glowClass: 'shadow-[0_0_20px_rgba(110,231,183,0.3)]' },
    music: { enabled: false, volume: 0.4, label: 'Healing Music', icon: Music, colorClass: 'from-purple-400 to-fuchsia-500', glowClass: 'shadow-[0_0_20px_rgba(192,132,252,0.3)]' },
  });

  // Breathing Visualizer State (6-second cycle: 3s inhale, 3s exhale)
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'exhale'>('inhale');

  // Web Audio Refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);
  const synthNodesRef = useRef<Record<string, any>>({});

  // Cycle breathing indicator
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setBreathPhase((prev) => (prev === 'inhale' ? 'exhale' : 'inhale'));
      }, 3000);
    } else {
      setBreathPhase('inhale');
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Noise Buffer Generation
  const createNoiseBuffer = (ctx: AudioContext) => {
    if (noiseBufferRef.current) return noiseBufferRef.current;
    const bufferSize = ctx.sampleRate * 2; // 2 seconds of noise
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBufferRef.current = buffer;
    return buffer;
  };

  // Synthesize bird chirp sweep
  const triggerBirdChirp = (ctx: AudioContext, destination: AudioNode) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = 'sine';

    // Fast upward-downward frequency sweep
    osc.frequency.setValueAtTime(2800 + Math.random() * 400, now);
    osc.frequency.exponentialRampToValueAtTime(4200 + Math.random() * 400, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 200, now + 0.14);

    // Gain envelope
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gainNode);
    gainNode.connect(destination);
    osc.start(now);
    osc.stop(now + 0.15);
  };

  // Bird scheduler loop
  const startBirdScheduler = (ctx: AudioContext, destination: AudioNode) => {
    if (synthNodesRef.current.birds_timeout) {
      clearTimeout(synthNodesRef.current.birds_timeout);
    }

    const scheduleNext = () => {
      const nextDelay = 3000 + Math.random() * 5000; // every 3-8 seconds
      synthNodesRef.current.birds_timeout = setTimeout(() => {
        if (!audioCtxRef.current || !isPlaying || !channels.birds.enabled) return;
        
        // Trigger a double chirp call
        triggerBirdChirp(ctx, destination);
        setTimeout(() => {
          if (audioCtxRef.current && isPlaying && channels.birds.enabled) {
            triggerBirdChirp(ctx, destination);
          }
        }, 180);

        scheduleNext();
      }, nextDelay);
    };

    scheduleNext();
  };

  // Ambient Pad Chord Sequencer (Cmaj9 -> Am9 -> Fmaj9 -> G6)
  const startMusicSequencer = (ctx: AudioContext, destination: AudioNode) => {
    if (synthNodesRef.current.music_interval) {
      clearInterval(synthNodesRef.current.music_interval);
    }
    if (synthNodesRef.current.melody_interval) {
      clearInterval(synthNodesRef.current.melody_interval);
    }

    // Set up 4 sound oscillators for warm pad harmony
    const oscs: OscillatorNode[] = [];
    
    // Frequencies of backing chords
    const chordFrequencies = [
      [130.81, 196.00, 246.94, 329.63], // Cmaj9 (C3, G3, B3, E4)
      [110.00, 196.00, 220.00, 329.63], // Am9 (A2, G3, A3, E4)
      [87.31, 174.61, 261.63, 329.63],  // Fmaj9 (F2, F3, C4, E4)
      [98.00, 196.00, 293.66, 392.00],  // G6 (G2, G3, D4, G4)
    ];

    // Frequencies of melody notes from corresponding pentatonic scale
    const melodyNotes = [
      [392.00, 440.00, 523.25, 587.33, 659.25], // G4, A4, C5, D5, E5 for Cmaj9
      [440.00, 523.25, 587.33, 659.25, 783.99], // A4, C5, D5, E5, G5 for Am9
      [349.23, 392.00, 440.00, 523.25, 587.33], // F4, G4, A4, C5, D5 for Fmaj9
      [392.00, 440.00, 493.88, 587.33, 659.25], // G4, A4, B4, D5, E5 for G6
    ];

    let chordIdx = 0;

    // Start oscillators playing the initial backing pad chords
    chordFrequencies[chordIdx].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle'; // triangle has a warmer, flute-like tone than sine
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(250, ctx.currentTime); // Deep warm cello-like string sound

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.04, ctx.currentTime);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      osc.start();

      oscs.push(osc);
    });

    synthNodesRef.current.music_oscs = oscs;

    // 1. BACKING PAD LOOP: Cycle backing chords every 6 seconds with smooth portamento glides
    synthNodesRef.current.music_interval = setInterval(() => {
      if (!audioCtxRef.current || !isPlaying || !channels.music.enabled) return;
      chordIdx = (chordIdx + 1) % chordFrequencies.length;
      const now = ctx.currentTime;

      oscs.forEach((osc, idx) => {
        const nextFreq = chordFrequencies[chordIdx][idx];
        // Glide frequencies slowly over 2.5 seconds to sound like organic transitions
        osc.frequency.exponentialRampToValueAtTime(nextFreq, now + 2.5);
      });
    }, 6000);

    // 2. MELODY NOTE GENERATOR: Pluck a sweet, soft bell/harp note every 1.5 seconds
    synthNodesRef.current.melody_interval = setInterval(() => {
      if (!audioCtxRef.current || !isPlaying || !channels.music.enabled) return;
      
      const now = ctx.currentTime;
      const melOsc = ctx.createOscillator();
      const melGain = ctx.createGain();
      const melFilter = ctx.createBiquadFilter();

      // Soft triangle wave for bell/flute acoustic feel
      melOsc.type = 'triangle';
      
      // Cut off sharp digital highs to sound organic
      melFilter.type = 'lowpass';
      melFilter.frequency.setValueAtTime(750, now);

      // Randomly pick a note from the current chord's pentatonic melody pool
      const currentMelodyPool = melodyNotes[chordIdx];
      const noteFreq = currentMelodyPool[Math.floor(Math.random() * currentMelodyPool.length)];

      melOsc.frequency.setValueAtTime(noteFreq, now);

      // Plucked string envelope: slow attack (150ms), very long release (2.5s) to simulate a space reverb
      melGain.gain.setValueAtTime(0, now);
      melGain.gain.linearRampToValueAtTime(0.035, now + 0.15); 
      melGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

      melOsc.connect(melFilter);
      melFilter.connect(melGain);
      melGain.connect(destination);

      melOsc.start(now);
      melOsc.stop(now + 2.8);
    }, 1500);
  };

  const startChannel = (channel: SoundChannel) => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    
    stopChannel(channel);

    // Channel master gain
    const channelGain = ctx.createGain();
    channelGain.gain.setValueAtTime(channels[channel].volume, ctx.currentTime);
    channelGain.connect(ctx.destination);

    synthNodesRef.current[`${channel}_gain`] = channelGain;

    if (channel === 'waves') {
      // Beach Waves: Low-pass filtered noise with LFO volume swell
      const buffer = createNoiseBuffer(ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, ctx.currentTime);

      const swellLfo = ctx.createOscillator();
      swellLfo.frequency.setValueAtTime(0.16, ctx.currentTime); // ~6 second wave cycles
      
      const swellGain = ctx.createGain();
      swellGain.gain.setValueAtTime(0.55, ctx.currentTime);
      const swellMod = ctx.createGain();
      swellMod.gain.setValueAtTime(0.45, ctx.currentTime);

      swellLfo.connect(swellMod);
      swellMod.connect(swellGain.gain);

      source.connect(filter);
      filter.connect(swellGain);
      swellGain.connect(channelGain);

      swellLfo.start();
      source.start();

      synthNodesRef.current[`${channel}_source`] = source;
      synthNodesRef.current[`${channel}_lfo`] = swellLfo;

    } else if (channel === 'birds') {
      // Birds: Fired at random intervals through bird scheduler
      startBirdScheduler(ctx, channelGain);

    } else if (channel === 'rain') {
      // Rain: Low-passed white noise
      const buffer = createNoiseBuffer(ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, ctx.currentTime);

      source.connect(filter);
      filter.connect(channelGain);
      source.start();

      synthNodesRef.current[`${channel}_source`] = source;

    } else if (channel === 'wind') {
      // Wind: Bandpass swept filtered noise
      const buffer = createNoiseBuffer(ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.0, ctx.currentTime);

      const windLfo = ctx.createOscillator();
      windLfo.frequency.setValueAtTime(0.08, ctx.currentTime);
      const windGainNode = ctx.createGain();
      windGainNode.gain.setValueAtTime(140, ctx.currentTime);

      windLfo.connect(windGainNode);
      filter.frequency.setValueAtTime(400, ctx.currentTime);
      windGainNode.connect(filter.frequency);

      source.connect(filter);
      filter.connect(channelGain);

      windLfo.start();
      source.start();

      synthNodesRef.current[`${channel}_source`] = source;
      synthNodesRef.current[`${channel}_lfo`] = windLfo;

    } else if (channel === 'music') {
      // Music: Soft pad chord sequencer + bell melody
      startMusicSequencer(ctx, channelGain);
    }
  };

  const stopChannel = (channel: SoundChannel) => {
    // Cleanup nodes
    if (synthNodesRef.current[`${channel}_source`]) {
      try { synthNodesRef.current[`${channel}_source`].stop(); } catch (e) {}
      delete synthNodesRef.current[`${channel}_source`];
    }
    if (synthNodesRef.current[`${channel}_lfo`]) {
      try { synthNodesRef.current[`${channel}_lfo`].stop(); } catch (e) {}
      delete synthNodesRef.current[`${channel}_lfo`];
    }
    if (synthNodesRef.current.birds_timeout && channel === 'birds') {
      clearTimeout(synthNodesRef.current.birds_timeout);
      delete synthNodesRef.current.birds_timeout;
    }
    if (channel === 'music') {
      if (synthNodesRef.current.music_interval) {
        clearInterval(synthNodesRef.current.music_interval);
        delete synthNodesRef.current.music_interval;
      }
      if (synthNodesRef.current.melody_interval) {
        clearInterval(synthNodesRef.current.melody_interval);
        delete synthNodesRef.current.melody_interval;
      }
      if (synthNodesRef.current.music_oscs) {
        synthNodesRef.current.music_oscs.forEach((osc: OscillatorNode) => {
          try { osc.stop(); } catch (e) {}
        });
        delete synthNodesRef.current.music_oscs;
      }
    }
    if (synthNodesRef.current[`${channel}_gain`]) {
      synthNodesRef.current[`${channel}_gain`].disconnect();
      delete synthNodesRef.current[`${channel}_gain`];
    }
  };

  // Sync synthesizer state changes
  useEffect(() => {
    if (isPlaying) {
      if (!audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioCtxRef.current = new AudioContextClass();
      }

      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }

      Object.keys(channels).forEach((ch) => {
        const channelKey = ch as SoundChannel;
        const chState = channels[channelKey];
        
        if (chState.enabled) {
          if (!synthNodesRef.current[`${channelKey}_gain`]) {
            startChannel(channelKey);
          } else {
            const gainNode = synthNodesRef.current[`${channelKey}_gain`];
            gainNode.gain.setValueAtTime(chState.volume, audioCtxRef.current!.currentTime);
          }
        } else {
          if (synthNodesRef.current[`${channelKey}_gain`]) {
            stopChannel(channelKey);
          }
        }
      });
    } else {
      Object.keys(channels).forEach((ch) => {
        stopChannel(ch as SoundChannel);
      });
    }
  }, [isPlaying, channels]);

  // Cleanup synthesizer on component unmount
  useEffect(() => {
    return () => {
      const channelsList: SoundChannel[] = ['waves', 'birds', 'rain', 'wind', 'music'];
      channelsList.forEach((ch) => stopChannel(ch));
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
    };
  }, []);

  const handleToggleChannel = (channel: SoundChannel) => {
    setChannels((prev) => ({
      ...prev,
      [channel]: {
        ...prev[channel],
        enabled: !prev[channel].enabled,
      },
    }));
  };

  const handleVolumeChange = (channel: SoundChannel, val: number) => {
    setChannels((prev) => ({
      ...prev,
      [channel]: {
        ...prev[channel],
        volume: val,
      },
    }));
  };

  // Toggle master audio
  const handleTogglePlay = () => {
    setIsPlaying((prev) => !prev);
  };

  // Sub-services categorized (Healie-centric Copy)
  const categoriesData: Record<Category, { title: string; desc: string; services: SubService[] }> = {
    'evidence-based': {
      title: 'Evidence-Based Modalities',
      desc: 'Scientific, structured cognitive and behavioral tools to reframe habits, build resilience, and regulate distress.',
      services: [
        {
          id: 'cbt-therapy',
          title: 'CBT Therapy',
          description: 'Identify and challenge negative thought loops. Learn to reframe automated thinking patterns and choose healthier behaviors.',
          helpsWith: 'Negative thinking, daily anxiety, stress loops',
          technique: 'Cognitive Restructuring & Thought Records',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364.364l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          ),
        },
        {
          id: 'act-therapy',
          title: 'ACT Therapy',
          description: 'Cultivate psychological flexibility by accepting difficult emotions instead of fighting them, aligning actions to your core values.',
          helpsWith: 'Overthinking, value struggles, emotional avoidance',
          technique: 'Cognitive Defusion & Value Clarification',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
        {
          id: 'dbt-therapy',
          title: 'DBT Therapy',
          description: 'Learn mindfulness, distress tolerance, and interpersonal communication to manage intense feelings without feeling overwhelmed.',
          helpsWith: 'Emotional mood swings, relationship stress, impulse triggers',
          technique: 'DBT TIPP & Wise Mind Grounding',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01M5 10a7 7 0 1114 0c0 2.75-1.125 5.25-3 7m-8 0c-1.875-1.75-3-4.25-3-7z" />
            </svg>
          ),
        },
      ],
    },
    'healing-recovery': {
      title: 'Healing & Recovery',
      desc: 'Trauma-informed care, emotional restoration, and addiction support designed to gently mend safety and trust.',
      services: [
        {
          id: 'trauma-support',
          title: 'Trauma Support',
          description: 'Process past pain in a safety-first space. Rebuild somatic containment, boundary health, and your relationship with yourself.',
          helpsWith: 'Hyperarousal, somatic memory spikes, flashbacks',
          technique: 'Somatic Resourcing & Safe Spaces',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ),
        },
        {
          id: 'addiction-recovery',
          title: 'Addiction Recovery',
          description: 'Coping tools to address cravings and behavioral triggers. Re-establish emotional equilibrium and sustainable lifestyle habits.',
          helpsWith: 'Compulsive loops, craving surges, habit cues',
          technique: 'Urge Surfing & Dialectical Abstinence',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 7.89M9 11l3 3L22 4" />
            </svg>
          ),
        },
        {
          id: 'emotional-healing',
          title: 'Emotional Healing',
          description: 'Heal from internal boundaries fragmentation. Cultivate radical self-compassion, emotional integration, and somatic warmth.',
          helpsWith: 'Self-criticism, old emotional baggage, inner conflicts',
          technique: 'Loving-Kindness (Metta) Somatic Integration',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          ),
        },
      ],
    },
    'grief-regulation': {
      title: 'Grief & Emotional Regulation',
      desc: 'Safe therapeutic guidance to process profound loss, ease chronic frustrations, and establish healthy expression.',
      services: [
        {
          id: 'grief-counseling',
          title: 'Grief Counseling',
          description: 'Process loss at your own pace. Discover ways to integrate your sorrow, honor memories, and transition gently forward.',
          helpsWith: 'Bereavement, sudden loss, transition adjustment pain',
          technique: 'Dual-Process Grief Model & Memory Work',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          ),
        },
        {
          id: 'anger-management',
          title: 'Anger Management',
          description: 'Uncover the root triggers of irritability. Regulate somatic anger sensations and communicate boundaries constructively.',
          helpsWith: 'Irritability, physiological temper flares, conflict friction',
          technique: 'Somatic Cooling & Boundary Scripts',
          icon: (
            <svg className="h-6 w-6 text-shehealy-lilac-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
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
            currentPath="/services/therapy-healing"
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
                Therapy & Recovery
              </motion.div>
              
              <motion.p
                variants={heroItemVariants}
                className="mb-5 mt-6 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500"
              >
                Empathetic. Safe. Evidence-Based.
              </motion.p>

              <motion.h1
                variants={heroItemVariants}
                className="font-display text-4xl font-semibold leading-[0.96] tracking-[-0.05em] sm:text-5xl lg:text-7xl"
              >
                Therapy & Healing
              </motion.h1>
              
              <motion.p
                variants={heroItemVariants}
                className="mt-6 max-w-lg text-lg leading-8 text-shehealy-muted sm:text-xl sm:leading-9"
              >
                Your emotional recovery deserves a structured yet deeply gentle approach. 
                Explore professional therapies and specialized support spaces designed to restore your mental well-being, 
                guide you through transitions, and foster lasting self-compassion.
              </motion.p>
              
              <motion.div variants={heroItemVariants} className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/auth?next=/healie/healers&type=healie"
                  className="rounded-full bg-shehealy-lilac-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_18px_rgba(174,135,239,0.35)] transition hover:bg-shehealy-lilac-600 hover:shadow-[0_6px_24px_rgba(174,135,239,0.45)] hover:-translate-y-0.5"
                >
                  Find a Therapist
                </Link>
                <Link
                  href="#sound-sanctuary"
                  className="rounded-full border border-white/75 bg-white/40 px-6 py-3 text-sm font-semibold text-shehealy-ink shadow-sm transition hover:bg-white/60 hover:text-shehealy-lilac-600 hover:-translate-y-0.5"
                >
                  Try Sound Sanctuary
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
                    src="/images/services/therapy-healing-hero.png"
                    alt="Tranquil illustration representing psychological healing, inner peace, and therapeutic growth"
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

      {/* Ambient Soundscape sanctuary Widget */}
      <SectionReveal id="sound-sanctuary" as="section" className="px-6 py-20 sm:px-8 lg:px-10 lg:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-[2.5rem] border border-white/60 bg-white/60 p-8 shadow-[0_20px_50px_rgba(109,87,146,0.06)] backdrop-blur-xl md:p-12">
            
            <div className="text-center max-w-2xl mx-auto mb-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-shehealy-lilac-100 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-shehealy-lilac-500 border border-white">
                <Music className="h-3.5 w-3.5 text-shehealy-lilac-500 shrink-0" /> Ambient Soundboard
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-shehealy-ink sm:text-4xl">
                The Healing Soundscape Sanctuary
              </h2>
              <p className="mt-3 text-sm text-shehealy-muted">
                Create your own calming environment. Tap any card below to turn it on, and drag the slider inside to mix the volumes.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center mb-8">
              {/* Master Play Button */}
              <button
                type="button"
                onClick={handleTogglePlay}
                className="flex items-center gap-3 rounded-full px-8 py-4 text-sm font-semibold transition cursor-pointer shadow-[0_4px_18px_rgba(174,135,239,0.3)] bg-shehealy-lilac-500 hover:bg-shehealy-lilac-600 text-white"
                style={{
                  backgroundColor: isPlaying ? 'var(--color-shehealy-rose-300, #f7d8ea)' : undefined,
                  color: isPlaying ? 'var(--color-shehealy-rose-text, #bd4b8d)' : undefined,
                }}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm shrink-0">
                  {isPlaying ? (
                    <svg className="h-2.5 w-2.5 text-shehealy-rose-text" fill="currentColor" viewBox="0 0 24 24">
                      <path fillRule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clipRule="evenodd" />
                    </svg>
                  ) : (
                    <svg className="h-2.5 w-2.5 text-shehealy-lilac-500 translate-x-[0.5px]" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </span>
                <span>{isPlaying ? 'Pause Soundscape' : 'Activate Soundscape'}</span>
              </button>
            </div>

            {/* Simple Grid of Sound Cards */}
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 mb-8">
              {(Object.keys(channels) as SoundChannel[]).map((key) => {
                const ch = channels[key];
                const active = isPlaying && ch.enabled;
                return (
                  <div
                    key={key}
                    onClick={() => {
                      if (!isPlaying) {
                        setIsPlaying(true);
                      }
                      handleToggleChannel(key);
                    }}
                    className={`flex flex-col justify-between p-5 rounded-2xl border transition-all duration-300 cursor-pointer select-none ${
                      active
                        ? 'bg-white border-shehealy-lilac-300 shadow-md ' + ch.glowClass
                        : 'bg-white/30 border-white/50 hover:bg-white/50'
                    }`}
                  >
                    <div className="text-center pb-4">
                      {/* Icon & Label */}
                      <span className="block mb-2 text-shehealy-lilac-500 flex justify-center"><ch.icon className="h-8 w-8" /></span>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-shehealy-ink">
                        {ch.label}
                      </h4>
                      <span className="text-[0.62rem] text-shehealy-muted mt-1 block font-semibold">
                        {active ? 'PLAYING' : 'MUTED'}
                      </span>
                    </div>

                    {/* Simple embedded volume slider */}
                    <div 
                      className="space-y-1.5 pt-2 border-t border-shehealy-line-soft/60"
                      onClick={(e) => e.stopPropagation()} // Prevent card toggle when dragging slider
                    >
                      <div className="flex justify-between items-center text-[0.62rem] text-shehealy-muted">
                        <span>Volume</span>
                        <span>{Math.round(ch.volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={ch.volume}
                        disabled={!ch.enabled}
                        onChange={(e) => handleVolumeChange(key, parseFloat(e.target.value))}
                        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-shehealy-lilac-100 accent-shehealy-lilac-500 disabled:opacity-30 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Simpler Centered Breath Prompt */}
            <div className="text-center rounded-2xl bg-white/40 border border-white/70 p-5 max-w-md mx-auto">
              <div className="flex justify-center items-center gap-3">
                {/* Slow pulsing breathing circle */}
                <motion.div
                  animate={{
                    scale: isPlaying ? (breathPhase === 'inhale' ? 1.35 : 1.0) : 1.0,
                  }}
                  transition={{
                    duration: 3,
                    ease: 'easeInOut',
                  }}
                  className="h-6 w-6 rounded-full bg-shehealy-lilac-400 opacity-60"
                />
                <p className="text-xs font-bold uppercase tracking-wider text-shehealy-ink flex items-center justify-center gap-1.5">
                  {isPlaying ? (
                    breathPhase === 'inhale' ? (
                      <>
                        <Wind className="h-3.5 w-3.5 text-shehealy-lilac-500 animate-pulse" />
                        Inhale slowly...
                      </>
                    ) : (
                      <>
                        <Wind className="h-3.5 w-3.5 text-shehealy-lilac-500 animate-pulse rotate-180" />
                        Exhale slowly...
                      </>
                    )
                  ) : (
                    'Activate soundscape to practice synchronized breathing.'
                  )}
                </p>
              </div>
            </div>

            <p className="text-[0.72rem] text-center text-shehealy-muted mt-5 font-semibold">
              Use headphones for the best experience!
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
              Pillars of Healing
            </p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-4xl lg:text-5xl">
              Professional Care Modalities
            </h2>
            <p className="mt-5 text-base text-shehealy-muted">
              Different emotional needs require different approaches. Explore our clinical modalities 
              and grief counseling practices designed to support your journey.
            </p>
          </div>

          {/* Interactive Navigation Tabs */}
          <div className="flex justify-center mb-12">
            <div className="inline-flex rounded-full border border-white/80 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
              <button
                type="button"
                onClick={() => setActiveTab('evidence-based')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'evidence-based'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Brain className="h-3.5 w-3.5 shrink-0" /> Evidence-Based
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('healing-recovery')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'healing-recovery'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <Activity className="h-3.5 w-3.5 shrink-0" /> Healing & Recovery
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('grief-regulation')}
                className={`rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'grief-regulation'
                    ? 'bg-shehealy-lilac-500 text-white shadow-[0_4px_14px_rgba(174,135,239,0.3)]'
                    : 'text-shehealy-muted hover:text-shehealy-ink'
                }`}
              >
                <LifeBuoy className="h-3.5 w-3.5 shrink-0" /> Grief & Regulation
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
                            <span className="font-semibold text-shehealy-ink">Core Practice: </span>
                            <span className="text-shehealy-muted">{service.technique}</span>
                          </div>
                        </div>
                      </div>

                      {/* CTA */}
                      <div className="mt-8 pt-2">
                        <Link
                          href="/auth?next=/healie/healers&type=healie"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-shehealy-lilac-500 hover:text-shehealy-lilac-600 transition"
                        >
                          <span>Begin Therapy Consultation</span>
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
                Unsure which therapy modality is right for you?
              </h3>
              <p className="mt-2 text-sm text-shehealy-muted max-w-xl mx-auto">
                Take our gentle, confidential questionnaire to map your emotional needs. 
                We will suggest the best personalized therapeutic practices and connect you with matching doctors.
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
                  Try Eiva: Interactive Emotional Support
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-shehealy-muted sm:text-base">
                  Eiva is here 24/7 to provide comfort, guide you through cognitive thought-records, 
                  lead a bilateral tapping mindfulness reset, or check in on your grief process. She is a supportive 
                  preliminary companion as you transition into seeking professional healing.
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
                    {/* Spark icon */}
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

      {/* Emergency & Crisis Lifelines */}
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
                Govt. of India&apos;s 24/7 mental health helpline. Toll-free, confidential, and multi-lingual.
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
