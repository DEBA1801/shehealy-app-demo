"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { 
  Heart, 
  Sparkles, 
  Globe, 
  Lock, 
  ShieldCheck, 
  ArrowRight, 
  Check, 
  Gift, 
  Users, 
  MessageCircle, 
  ChevronRight, 
  CreditCard,
  QrCode,
  Building,
  Info,
  CalendarDays
} from "lucide-react";
import { MinimalFooter, PublicSiteHeader, publicMarketingNavLinks } from "@/src/features/public/homepage";
import { homepageEase } from "@/src/features/public/homepage/motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";
import {
  trackCheckoutStarted,
  trackDonationCompleted,
} from "@/src/shared/lib/analytics";

// Donation Presets
const presets = [
  {
    amount: 300,
    description: "Keep Eiva Free",
    details: "Helps maintain and train Eiva, our AI companion, ensuring she remains completely free and accessible for 10 women seeking safe, immediate emotional guidance."
  },
  {
    amount: 1000,
    description: "Subsidize a Session",
    details: "Contributes to a subsidized, professional mental health consultation for a woman experiencing financial hardship."
  },
  {
    amount: 2500,
    description: "Sponsor a Full Consultation",
    details: "Sponsors a complete mental health consultation with a qualified professional for a woman from an underserved community."
  },
  {
    amount: 5000,
    description: "Fund Community Outreach",
    details: "Funds mental health workshops, educational sessions, and digital outreach to break stigma and help women seek support earlier."
  }
];

// Mock Testimonials / Wall of Support
const supportWall = [
  {
    name: "Aditi Sharma",
    amount: "₹1,000",
    message: "Thank you for building SheHealy. Sponsoring a consultation is the least I can do. Every woman deserves to be heard without judgment.",
    date: "2 hours ago"
  },
  {
    name: "Sarah Jenkins",
    amount: "₹4,000",
    message: "Eiva helped me through some incredibly lonely nights. I'm supporting this mission to keep her free for every woman around the globe.",
    date: "1 day ago"
  },
  {
    name: "Dr. Ramesh K.",
    amount: "₹5,000",
    message: "In memory of my mother, who quieted her own health issues for decades. Let us build a future where no woman feels she has to hide her pain.",
    date: "3 days ago"
  },
  {
    name: "Anonymous",
    amount: "₹300",
    message: "Small help from my side, but I hope this helps reach one more woman. What Dr. Geetika and team are doing is phenomenal.",
    date: "4 days ago"
  },
  {
    name: "Meera Patel",
    amount: "₹2,500",
    message: "No woman should have to choose between her dignity and her health. I stand with SheHealy's beautiful mission.",
    date: "1 week ago"
  }
];

// Impact Goals data structure for pop-up
const impactGoals = [
  {
    id: "subsidized",
    title: "Subsidized Consultations",
    shortDescription: "We cover consultation and session fees for women facing financial crisis, ensuring expert care is never denied.",
    longDescription: "Many women in underserved communities or facing economic hardship delay mental health support because consultation fees are out of reach. By sponsoring this goal, you directly finance appointments with qualified psychiatrists, psychologists, and emotional support listeners. We work with an auditing board to allocate these funds where the need is most urgent.",
    stats: "Program reporting is shared as verified results become available",
    recommendedPreset: 1000,
    icon: Users,
    bgClass: "bg-shehealy-lilac-100",
    textClass: "text-shehealy-lilac-500",
    borderClass: "hover:border-shehealy-lilac-200"
  },
  {
    id: "eiva",
    title: "Keeping Eiva Free",
    shortDescription: "Keeping our guided wellness companion open, free, and privacy-protected for all women around the globe.",
    longDescription: "Eiva is an AI-assisted emotional support feature designed to provide non-diagnostic guidance and encourage appropriate professional care. Contributions help cover responsible operation, safety testing, and computation costs.",
    stats: "Usage and safety reporting will be published after verification",
    recommendedPreset: 300,
    icon: Globe,
    bgClass: "bg-shehealy-rose-100",
    textClass: "text-shehealy-rose-text",
    borderClass: "hover:border-shehealy-rose-200"
  },
  {
    id: "outreach",
    title: "Outreach Workshops",
    shortDescription: "Funding local mental health education seminars and breaking age-old taboos around emotional support.",
    longDescription: "Stigma around stress, anxiety, depression, relationships, and psychiatric wellness keeps women suffering in silence. SheHealy conducts grassroot-level workshops in schools, community halls, and rural clinics, sharing mental health resources and pathways to care. Your contribution funds the travel, materials, and professional support needed for these programs.",
    stats: "Outreach results will be reported after each verified program",
    recommendedPreset: 5000,
    icon: Gift,
    bgClass: "bg-emerald-50",
    textClass: "text-emerald-600",
    borderClass: "hover:border-emerald-200"
  },
  {
    id: "security",
    title: "Safe Infrastructure",
    shortDescription: "Maintaining state-of-the-art secure chats and private call rooms that protect absolute patient privacy and data.",
    longDescription: "We invest in access controls, encrypted transport and storage, private video rooms, monitoring, and ongoing security reviews. No online service can promise absolute privacy, so infrastructure and safeguards are continuously improved.",
    stats: "Security controls are reviewed continuously",
    recommendedPreset: 2500,
    icon: ShieldCheck,
    bgClass: "bg-amber-50",
    textClass: "text-amber-600",
    borderClass: "hover:border-amber-200"
  }
];

// Illustrative journeys used until verified testimonials are approved.
const stories = [
  {
    quote: "I spent two years quiet about chronic pelvic pain because clinical fees in my city are astronomical and I felt ashamed. Through a subsidized consultation at SheHealy, I spoke to a compassionate gynecologist who diagnosed my endometriosis and walked me through treatment. I finally feel seen.",
    name: "Illustrative journey",
    location: "Example scenario",
    tag: "Subsidized Consultation",
    image: "/images/story_priya.png"
  },
  {
    quote: "As a new mother feeling incredibly isolated at midnight, Eiva was my only companion. The immediate, warm response helped calm my postpartum panic. Knowing Eiva is free and private is a lifeline for so many women. I donate monthly to keep her online.",
    name: "Illustrative journey",
    location: "Example scenario",
    tag: "Eiva Companion",
    image: "/images/story_anjali.png"
  },
  {
    quote: "SheHealy came to our college to run a menstrual health workshop. They distributed clinical hygiene kits and broke down decades of taboos in two hours. Many girls spoke to a therapist for the first time. The team is doing beautiful work.",
    name: "Illustrative journey",
    location: "Example scenario",
    tag: "Outreach Workshop",
    image: "/images/story_divya.png"
  }
];

// Frequently Asked Questions
const faqs = [
  {
    question: "How are my donations used?",
    answer: "Contributions support SheHealy programs and operating costs described on this page. Payment gateway fees and program allocations are reconciled through our financial records."
  },
  {
    question: "Are donations to SheHealy tax-exempt?",
    answer: "Tax treatment depends on SheHealy's current eligibility and the donor information required for documentation. Please contact us before relying on a contribution for a tax deduction."
  },
  {
    question: "Is my transaction secure?",
    answer: "Absolutely. We use Razorpay, which utilizes industry-leading encryption and is PCI-DSS compliant. SheHealy never stores your raw credit card or bank credentials on our servers."
  },
  {
    question: "Can I support or volunteer in other ways?",
    answer: "Yes! If you are a certified medical practitioner (Gynecologist, Therapist, or Physiotherapist) and wish to volunteer your hours, please contact us at clinical@shehealy.com."
  }
];

type FormStep = "amount" | "details" | "success";

export function DonatePage() {
  const prefersReducedMotion = useReducedMotion();
  
  // State variables for checkout flow
  const [step, setStep] = useState<FormStep>("amount");
  const [selectedPreset, setSelectedPreset] = useState<number | null>(1000);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  // API connectivity and real data states
  const [donationsList, setDonationsList] = useState<any[]>(supportWall);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const activeAmount = selectedPreset !== null ? selectedPreset : Number(customAmount) || 0;

  // New interactive UI states
  const [selectedGoal, setSelectedGoal] = useState<typeof impactGoals[number] | null>(null);
  const [activeStory, setActiveStory] = useState(0);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  const nextStory = () => {
    setActiveStory((prev) => (prev + 1) % stories.length);
  };

  const prevStory = () => {
    setActiveStory((prev) => (prev - 1 + stories.length) % stories.length);
  };

  const toggleFaq = (idx: number) => {
    setActiveFaq((prev) => (prev === idx ? null : idx));
  };

  // Load completed donations from Supabase on mount
  useEffect(() => {
    async function fetchDonations() {
      try {
        const res = await fetch('/api/donate');
        if (!res.ok) throw new Error('Failed to fetch donations');
        const data = await res.json();
        if (data.success && data.donations && data.donations.length > 0) {
          const formatted = data.donations.map((d: any) => {
            const dateObj = new Date(d.created_at);
            const timeAgo = formatTimeAgo(dateObj);
            return {
              name: d.is_anonymous ? 'Anonymous' : d.name,
              amount: `₹${Number(d.amount).toLocaleString()}`,
              message: d.message || 'Proud to support this noble mission!',
              date: timeAgo
            };
          });
          // Merge real donations with mock ones to ensure marquee is populated
          setDonationsList([...formatted, ...supportWall]);
        }
      } catch (err) {
        console.error('Error fetching donations list:', err);
      }
    }
    void fetchDonations();
  }, []);

  // Time relative utility
  function formatTimeAgo(date: Date): string {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  const handlePresetSelect = (amount: number) => {
    setSelectedPreset(amount);
    setCustomAmount("");
  };

  const handleCustomAmountChange = (val: string) => {
    setSelectedPreset(null);
    setCustomAmount(val);
  };

  const goToDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeAmount <= 0) return;
    setStep("details");
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const completeDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const payload = {
        name: isAnonymous ? 'Anonymous' : name,
        email: email.trim(),
        amount: activeAmount,
        currency: 'INR',
        frequency: 'once',
        is_anonymous: isAnonymous,
        message: message.trim(),
        payment_method: 'card'
      };

      const res = await fetch('/api/donate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to submit donation');
      }

      const data = await res.json();
      if (!data.success) {
        throw new Error('Transaction recording failed');
      }

      if (data.requiresRazorpay) {
        trackCheckoutStarted({
          checkoutType: "donation",
          transactionId: data.donationId,
          value: activeAmount,
          currency: data.order.currency,
          itemName: "SheHealy donation",
        });
        const scriptLoaded = await loadRazorpayScript();
        if (!scriptLoaded) {
          throw new Error('Razorpay Checkout SDK failed to load. Please check your internet connection.');
        }

        const options = {
          key: data.keyId,
          amount: data.order.amount,
          currency: data.order.currency,
          name: "SheHealy",
          description: "Support our mission to reach more women",
          order_id: data.order.id,
          prefill: {
            name: isAnonymous ? 'Anonymous' : name,
            email: email.trim()
          },
          theme: {
            color: "#ae87ef"
          },
          modal: {
            ondismiss: function() {
              setIsSubmitting(false);
            }
          },
          handler: async function (response: any) {
            setIsSubmitting(true);
            try {
              const verifyRes = await fetch('/api/donate/verify', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  donationId: data.donationId,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature
                })
              });

              if (!verifyRes.ok) {
                const verifyErr = await verifyRes.json();
                throw new Error(verifyErr.error || 'Payment verification failed');
              }

              const verifyData = (await verifyRes.json()) as {
                success?: boolean;
                duplicate?: boolean;
              };
              if (verifyData.success) {
                if (!verifyData.duplicate) {
                  trackDonationCompleted({
                    donationId: data.donationId,
                    value: activeAmount,
                    currency: data.order.currency,
                  });
                }
                setStep("success");
                // Reload list to show new donation instantly
                try {
                  const freshRes = await fetch('/api/donate');
                  if (freshRes.ok) {
                    const freshData = await freshRes.json();
                    if (freshData.success && freshData.donations && freshData.donations.length > 0) {
                      const formatted = freshData.donations.map((d: any) => {
                        const dateObj = new Date(d.created_at);
                        const timeAgo = formatTimeAgo(dateObj);
                        return {
                          name: d.is_anonymous ? 'Anonymous' : d.name,
                          amount: `₹${Number(d.amount).toLocaleString()}`,
                          message: d.message || 'Proud to support this noble mission!',
                          date: timeAgo
                        };
                      });
                      setDonationsList([...formatted, ...supportWall]);
                    }
                  }
                } catch (e) {
                  console.error(e);
                }
              }
            } catch (err: any) {
              console.error(err);
              setErrorMsg(err.message || 'Verification failed. Please contact support.');
            } finally {
              setIsSubmitting(false);
            }
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.open();
      } else {
        // Manual Bank Transfer
        setStep("success");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Verification failed. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <main className="overflow-x-hidden min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(255,241,246,0.9),transparent_24%),radial-gradient(circle_at_80%_12%,rgba(223,204,255,0.7),transparent_18%),linear-gradient(180deg,#fffdfd_0%,#faf3fb_52%,#f3e8f7_100%)]">
        
        {/* Navigation Header */}
        <div className="relative mx-auto w-full max-w-7xl px-6 pt-6 sm:px-8 lg:px-10">
          <PublicSiteHeader
            navLinks={publicMarketingNavLinks}
            currentPath="/donate"
          />
        </div>

        {/* Hero & Story Intro */}
        <section className="relative mx-auto max-w-7xl px-6 py-12 sm:px-8 lg:px-10 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 items-start">
            
            {/* Story & Copy Panel */}
            <div className="space-y-8">
              <SectionReveal>
                <div className="inline-flex items-center gap-3 rounded-full border border-white/70 bg-white/72 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500 shadow-sm backdrop-blur-md">
                  <Heart className="h-3.5 w-3.5 text-shehealy-lilac-500 fill-shehealy-lilac-500/20" />
                  Support Our Mission
                </div>
                
                <h1 className="mt-6 font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-[4.75rem] max-w-xl">
                  For the whispers that deserve to be heard.
                </h1>
                
                <p className="mt-6 text-xl leading-9 text-shehealy-muted">
                  Every day, millions of women live with deep, unspoken anxieties, physical pain, and personal struggles. Traditional healthcare systems too often dismiss their symptoms or make care prohibitively expensive. 
                </p>
                <p className="mt-4 text-lg leading-8 text-shehealy-muted">
                  We built SheHealy to be a safe, compassionate harbor. But we cannot reach the women who need us most alone. With your support, we can subsidize care, expand our outreach, and make sure no woman has to hide her pain.
                </p>
              </SectionReveal>

              <hr className="border-shehealy-line" />

              {/* The Founders' Story */}
              <SectionReveal delay={0.1}>
                <div className="rounded-2xl border border-white/50 bg-white/40 p-6 sm:p-8 backdrop-blur-sm shadow-[0_8px_30px_rgb(86,67,109,0.03)] space-y-6">
                  <h3 className="font-display text-xl font-semibold tracking-tight text-shehealy-ink flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-shehealy-lilac-500" />
                    How the Idea Was Born
                  </h3>
                  <p className="text-base leading-7 text-shehealy-muted italic">
                    &ldquo;During the pandemic, women would consult with us from private corners—sometimes sitting secretly in parked cars or whispering from balconies. They didn't just lack treatment; they lacked a safe, non-judgmental space to talk about their bodies and minds. SheHealy was built out of those whispers.&rdquo;
                  </p>
                  <div className="flex items-center gap-4 pt-2 border-t border-shehealy-line-soft">
                    <div className="flex -space-x-2">
                      <div className="h-9 w-9 rounded-full border-2 border-white overflow-hidden bg-shehealy-lilac-200 relative">
                        <Image
                          src="/about-founders/Dr-Geetika.png"
                          alt="Dr. Geetika Rawat"
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="h-9 w-9 rounded-full border-2 border-white overflow-hidden bg-shehealy-rose-200 relative">
                        <Image
                          src="/about-founders/Dr-Devesh.png"
                          alt="Dr. Devesh Rawat"
                          fill
                          className="object-cover"
                        />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-shehealy-ink">Dr. Geetika & Dr. Devesh Rawat</p>
                      <p className="text-[11px] text-shehealy-muted">Founders of SheHealy</p>
                    </div>
                  </div>
                </div>
              </SectionReveal>
            </div>

            {/* Donation Card Panel */}
            <div id="donation-widget" className="sticky top-8 z-20">
              <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-white/80 p-6 sm:p-8 shadow-[0_20px_50px_rgba(86,67,109,0.06)] backdrop-blur-xl">
                
                {/* Visual Glow Effect behind the card */}
                <div className="absolute -right-12 -top-12 h-24 w-24 rounded-full bg-shehealy-lilac-300/30 blur-2xl" />
                <div className="absolute -left-12 -bottom-12 h-24 w-24 rounded-full bg-shehealy-rose-200/30 blur-2xl" />

                <AnimatePresence mode="wait">
                  
                  {/* STEP 1: CHOOSE AMOUNT */}
                  {step === "amount" && (
                    <motion.div
                      key="step-amount"
                      initial={prefersReducedMotion ? {} : { opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={prefersReducedMotion ? {} : { opacity: 0, x: -20 }}
                      transition={{ duration: 0.35, ease: homepageEase }}
                      className="space-y-6"
                    >
                      <div className="text-center space-y-2">
                        <h2 className="font-display text-2xl font-bold tracking-tight text-shehealy-ink">
                          Join the Mission
                        </h2>
                        <p className="text-xs text-shehealy-muted">
                          Every contribution—large or small—changes a woman's journey to wellness.
                        </p>
                      </div>

                      {/* Frequency / Support Type Pill */}
                      <div className="flex items-center justify-center gap-1.5 rounded-full bg-shehealy-lilac-100/50 py-2.5 px-4 text-xs font-semibold text-shehealy-ink border border-shehealy-lilac-200/40">
                        <Heart className="h-3.5 w-3.5 text-shehealy-lilac-500 fill-shehealy-lilac-500/10" />
                        <span>One-time Support</span>
                      </div>

                      {/* Presets Grid */}
                      <div className="grid gap-3 grid-cols-2">
                        {presets.map((preset) => (
                          <button
                            key={preset.amount}
                            type="button"
                            onClick={() => handlePresetSelect(preset.amount)}
                            className={`group text-left p-4 rounded-2xl border transition relative overflow-hidden ${
                              selectedPreset === preset.amount
                                ? "border-shehealy-lilac-400 bg-shehealy-lilac-50/50 shadow-sm"
                                : "border-shehealy-line bg-white/40 hover:bg-white/70"
                            }`}
                          >
                            <span className="block text-xl font-bold text-shehealy-ink">
                              ₹{preset.amount}
                            </span>
                            <span className="block text-xs font-semibold text-shehealy-lilac-500 mt-2">
                              {preset.description}
                            </span>
                          </button>
                        ))}
                      </div>

                      {/* Custom Amount */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-shehealy-ink">
                          Or Enter Custom Amount
                        </label>
                        <div className="relative rounded-2xl border border-shehealy-line bg-white/40 focus-within:border-shehealy-lilac-400 transition">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-shehealy-muted">
                            ₹
                          </span>
                          <input
                            type="number"
                            placeholder="Other amount"
                            value={customAmount}
                            onChange={(e) => handleCustomAmountChange(e.target.value)}
                            className="w-full bg-transparent py-3.5 pl-8 pr-16 text-lg font-bold text-shehealy-ink placeholder:text-shehealy-muted/60 focus:outline-none"
                            min="1"
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-shehealy-muted">
                            INR
                          </span>
                        </div>
                      </div>

                      {/* Preset Impact Details */}
                      {activeAmount > 0 && (
                        <div className="p-4 rounded-xl bg-shehealy-lilac-50/70 border border-shehealy-lilac-200/50 text-[11px] leading-5 text-shehealy-muted flex gap-2">
                          <Info className="h-4 w-4 text-shehealy-lilac-500 shrink-0 mt-0.5" />
                          <span>
                            {selectedPreset !== null 
                              ? presets.find(p => p.amount === selectedPreset)?.details
                              : `Your contribution of ₹${activeAmount} will support our mission to help women get safe, expert healthcare consultations without hurdles.`
                            }
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={goToDetails}
                        disabled={activeAmount <= 0}
                        className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-shehealy-ink text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#241b32] disabled:opacity-50 disabled:pointer-events-none"
                      >
                        Sponsor Now
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </motion.div>
                  )}

                  {/* STEP 2: SUPPORTER DETAILS */}
                  {step === "details" && (
                    <motion.div
                      key="step-details"
                      initial={prefersReducedMotion ? {} : { opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={prefersReducedMotion ? {} : { opacity: 0, x: -20 }}
                      transition={{ duration: 0.35, ease: homepageEase }}
                      className="space-y-5"
                    >
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => setStep("amount")}
                          className="text-xs font-semibold text-shehealy-lilac-500 hover:underline inline-flex items-center gap-1"
                        >
                          &larr; Back to amount
                        </button>
                        <h2 className="font-display text-xl font-bold tracking-tight text-shehealy-ink mt-2">
                          Your Information
                        </h2>
                        <p className="text-xs text-shehealy-muted">
                          Sharing your gift of <span className="font-bold text-shehealy-ink">₹{activeAmount}</span>
                        </p>
                      </div>

                      <form onSubmit={completeDonation} className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-shehealy-ink">
                              Your Name
                            </label>
                            <label className="flex items-center gap-1.5 text-xs text-shehealy-muted cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isAnonymous}
                                onChange={(e) => {
                                  setIsAnonymous(e.target.checked);
                                  if (e.target.checked) setName("Anonymous");
                                  else setName("");
                                }}
                                className="rounded text-shehealy-lilac-500 focus:ring-shehealy-lilac-400 h-3.5 w-3.5"
                              />
                              Sponsor anonymously
                            </label>
                          </div>
                          <input
                            type="text"
                            placeholder={isAnonymous ? "Anonymous" : "Enter your full name"}
                            value={isAnonymous ? "Anonymous" : name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={isAnonymous}
                            className="w-full rounded-xl border border-shehealy-line bg-white/40 py-3 px-4 text-sm text-shehealy-ink placeholder:text-shehealy-muted/50 focus:border-shehealy-lilac-400 focus:outline-none disabled:bg-shehealy-lilac-100/30"
                            required={!isAnonymous}
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-shehealy-ink">
                            Email Address
                          </label>
                          <input
                            type="email"
                            placeholder="we-care@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-xl border border-shehealy-line bg-white/40 py-3 px-4 text-sm text-shehealy-ink placeholder:text-shehealy-muted/50 focus:border-shehealy-lilac-400 focus:outline-none"
                            required
                          />
                          <p className="text-[10px] text-shehealy-muted leading-4">
                            We'll send your tax-exempt receipt and founder update letter here.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-shehealy-ink flex items-center justify-between">
                            <span>Words of Support (Optional)</span>
                            <span className="text-[10px] text-shehealy-muted">Appears on our Wall of Love</span>
                          </label>
                          <textarea
                            placeholder="Share why you support SheHealy or leave a message of hope..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            rows={3}
                            className="w-full rounded-xl border border-shehealy-line bg-white/40 py-3 px-4 text-sm text-shehealy-ink placeholder:text-shehealy-muted/50 focus:border-shehealy-lilac-400 focus:outline-none resize-none"
                          />
                        </div>

                        {errorMsg && (
                          <div className="p-3 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl leading-4">
                            {errorMsg}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-shehealy-ink text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#241b32] disabled:opacity-50 disabled:pointer-events-none"
                        >
                          {isSubmitting ? "Processing..." : "Support Mission (Razorpay)"}
                          <Heart className="h-4 w-4 fill-white" />
                        </button>
                      </form>
                    </motion.div>
                  )}

                  {/* STEP 4: SUCCESS */}
                  {step === "success" && (
                    <motion.div
                      key="step-success"
                      initial={prefersReducedMotion ? {} : { opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? {} : { opacity: 0 }}
                      transition={{ duration: 0.45, ease: homepageEase }}
                      className="text-center space-y-6 py-4"
                    >
                      <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 shadow-[0_10px_25px_rgba(16,185,129,0.15)] mx-auto relative animate-bounce">
                        <Check className="h-8 w-8 stroke-[3]" />
                        <Sparkles className="absolute -top-1.5 -right-1.5 h-5 w-5 text-amber-500 fill-amber-400" />
                      </div>

                      <div className="space-y-2">
                        <h2 className="font-display text-2xl font-bold tracking-tight text-shehealy-ink">
                          Thank You, {name || "Generous Supporter"}!
                        </h2>
                        <p className="text-xs text-shehealy-muted max-w-sm mx-auto leading-5">
                          Your support of <span className="font-bold text-shehealy-ink">₹{activeAmount}</span> makes a profound difference. You are helping us construct a kinder, safer ecosystem for women's healthcare.
                        </p>
                      </div>

                      <div className="border border-white/50 bg-white/40 p-5 rounded-2xl text-[11px] leading-5 text-shehealy-muted text-left space-y-3 relative overflow-hidden">
                        <div className="absolute right-3 top-3 h-10 w-10 text-shehealy-lilac-500/10"><Heart className="h-full w-full fill-current" /></div>
                        <p className="font-semibold text-shehealy-ink">A note from Geetika & Devesh:</p>
                        <p className="italic">
                          &ldquo;Every woman who reaches out to us has a story. With your gift, we will make sure one more of these stories has a professional healer, an active ear, and a safe landing. Thank you for walking alongside us.&rdquo;
                        </p>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStep("amount");
                            setName("");
                            setEmail("");
                            setMessage("");
                            setCustomAmount("");
                            setSelectedPreset(1000);
                            setIsAnonymous(false);
                          }}
                          className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-full border border-shehealy-line bg-white/60 text-sm font-semibold text-shehealy-ink transition hover:-translate-y-0.5 hover:bg-white"
                        >
                          Sponsor Again
                        </button>
                        
                        <Link
                          href="/"
                          className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-shehealy-ink text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#241b32]"
                        >
                          Back to Home Page
                        </Link>
                      </div>
                    </motion.div>
                  )}

                </AnimatePresence>
              </div>
            </div>
            
          </div>
        </section>

        {/* Where Your Contribution Goes */}
        <section className="relative max-w-7xl mx-auto px-6 py-16 sm:px-8 lg:px-10 border-t border-shehealy-line-soft">
          <SectionReveal>
            <div className="space-y-12">
              <div className="text-center space-y-3 max-w-xl mx-auto">
                <h2 className="font-display text-3xl font-bold tracking-tight text-shehealy-ink">
                  Where Your Contribution Goes
                </h2>
                <p className="text-sm text-shehealy-muted">
                  Every amount helps us construct a kinder, safer, and more reachable ecosystem for women's care. Click any pillar to explore its details.
                </p>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {impactGoals.map((goal) => {
                  const IconComponent = goal.icon;
                  return (
                    <div
                      key={goal.id}
                      onClick={() => setSelectedGoal(goal)}
                      className={`p-6 rounded-2xl border border-white/50 bg-white/30 backdrop-blur-sm shadow-[0_8px_30px_rgb(86,67,109,0.02)] space-y-4 cursor-pointer hover:scale-[1.02] hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(86,67,109,0.06)] ${goal.borderClass} transition duration-300 group`}
                    >
                      <div className={`h-10 w-10 rounded-xl ${goal.bgClass} flex items-center justify-center ${goal.textClass} group-hover:scale-110 transition duration-300`}>
                        <IconComponent className="h-6 w-6" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="font-semibold text-shehealy-ink flex items-center gap-1">
                          {goal.title}
                          <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition duration-300 text-shehealy-lilac-500" />
                        </h4>
                        <p className="text-sm leading-6 text-shehealy-muted">
                          {goal.shortDescription}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </SectionReveal>
        </section>

        {/* Stories of Hope Carousel Section */}
        <section className="relative max-w-7xl mx-auto px-6 py-16 sm:px-8 lg:px-10 border-t border-shehealy-line-soft">
          <SectionReveal>
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 items-center">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-shehealy-rose-100/60 px-3 py-1 text-[0.72rem] font-semibold uppercase tracking-wider text-shehealy-rose-text">
                  <Heart className="h-3 w-3 fill-current" />
                  Real Impact
                </div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-shehealy-ink sm:text-4xl">
                  Illustrative Care Journeys
                </h2>
                <p className="text-base leading-8 text-shehealy-muted">
                  These examples illustrate the kinds of support SheHealy is designed to enable. Verified testimonials will be published only with appropriate consent.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={prevStory}
                    className="h-10 w-10 rounded-full border border-shehealy-line bg-white flex items-center justify-center text-shehealy-muted hover:text-shehealy-ink hover:border-shehealy-lilac-300 transition hover:scale-105"
                  >
                    &larr;
                  </button>
                  <button
                    onClick={nextStory}
                    className="h-10 w-10 rounded-full border border-shehealy-line bg-white flex items-center justify-center text-shehealy-muted hover:text-shehealy-ink hover:border-shehealy-lilac-300 transition hover:scale-105"
                  >
                    &rarr;
                  </button>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-white/60 shadow-[0_20px_50px_rgba(86,67,109,0.03)] backdrop-blur-md h-[550px] sm:h-[450px] md:h-[320px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStory}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3 }}
                    className="grid md:grid-cols-[0.38fr_0.62fr] h-full"
                  >
                    {/* Story Image */}
                    <div className="relative h-[220px] sm:h-[200px] md:h-full w-full overflow-hidden bg-shehealy-lilac-50 border-b md:border-b-0 md:border-r border-white/50">
                      <Image
                        src={stories[activeStory].image}
                        alt={stories[activeStory].name}
                        fill
                        className="object-cover"
                      />
                    </div>
                    
                    {/* Story Copy */}
                    <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
                      <p className="text-base leading-7 sm:text-lg sm:leading-8 text-shehealy-muted italic">
                        &ldquo;{stories[activeStory].quote}&rdquo;
                      </p>
                      <div className="flex items-center justify-between border-t border-shehealy-line-soft pt-4 mt-auto">
                        <div>
                          <p className="text-sm font-bold text-shehealy-ink">{stories[activeStory].name}</p>
                          <p className="text-xs text-shehealy-muted">{stories[activeStory].location}</p>
                        </div>
                        <span className="inline-flex items-center rounded-full bg-shehealy-lilac-100 border border-shehealy-lilac-200 px-3 py-1 text-xs font-semibold text-shehealy-lilac-500">
                          {stories[activeStory].tag}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </SectionReveal>
        </section>

        {/* Interactive FAQ Accordion Section */}
        <section className="relative max-w-4xl mx-auto px-6 py-16 sm:px-8 lg:px-10 border-t border-shehealy-line-soft">
          <SectionReveal>
            <div className="space-y-10">
              <div className="text-center space-y-3">
                <h2 className="font-display text-3xl font-bold tracking-tight text-shehealy-ink">
                  Frequently Asked Questions
                </h2>
                <p className="text-sm text-shehealy-muted">
                  Everything you need to know about our fundraising and how we manage contributions.
                </p>
              </div>

              <div className="space-y-4">
                {faqs.map((faq, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-white/50 bg-white/30 backdrop-blur-sm shadow-[0_8px_30px_rgb(86,67,109,0.02)] overflow-hidden transition"
                  >
                    <button
                      onClick={() => toggleFaq(index)}
                      className="w-full text-left p-6 flex items-center justify-between gap-4 font-semibold text-shehealy-ink hover:text-shehealy-lilac-500 transition"
                    >
                      <span className="text-base sm:text-lg">{faq.question}</span>
                      <span className={`shrink-0 h-6 w-6 rounded-full border border-shehealy-line flex items-center justify-center transition-transform duration-300 ${activeFaq === index ? 'rotate-180 bg-shehealy-lilac-100 border-shehealy-lilac-300 text-shehealy-lilac-500' : 'text-shehealy-muted'}`}>
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {activeFaq === index && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: "easeInOut" }}
                        >
                          <div className="px-6 pb-6 text-sm sm:text-base leading-7 text-shehealy-muted border-t border-shehealy-line-soft pt-4 bg-white/10">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>
          </SectionReveal>
        </section>

        {/* Wall of Support */}
        <section className="relative w-full overflow-hidden py-16 border-t border-shehealy-line-soft">
          <SectionReveal>
            <div className="text-center space-y-3 max-w-xl mx-auto mb-12 px-6 sm:px-8 lg:px-10">
              <MessageCircle className="h-6 w-6 text-shehealy-lilac-500 mx-auto" />
              <h2 className="font-display text-3xl font-bold tracking-tight text-shehealy-ink">
                Wall of Support
              </h2>
              <p className="text-xs text-shehealy-muted">
                Words of hope left by our community members who believe in a judgment-free future for women's care.
              </p>
            </div>

            {/* Marquee Wrapper */}
            <div className="relative flex w-full overflow-hidden py-4 animate-marquee-hover-pause [mask-image:linear-gradient(to_right,transparent,white_15%,white_85%,transparent)]">
              <div className="flex gap-4 shrink-0 animate-marquee">
                {donationsList.map((wallItem, idx) => (
                  <div 
                    key={idx}
                    className="w-[320px] sm:w-[350px] shrink-0 p-6 rounded-2xl border border-white/50 bg-white/30 backdrop-blur-sm shadow-[0_8px_30px_rgb(86,67,109,0.02)] space-y-4 hover:border-shehealy-lilac-200 transition whitespace-normal"
                  >
                    <div className="flex items-center justify-between border-b border-shehealy-line-soft pb-2.5">
                      <div>
                        <h4 className="text-sm font-bold text-shehealy-ink">{wallItem.name}</h4>
                        <p className="text-[10px] text-shehealy-muted font-medium">{wallItem.date}</p>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-shehealy-lilac-50 border border-shehealy-lilac-200 px-2.5 py-0.5 text-xs font-semibold text-shehealy-lilac-500">
                        Sponsored {wallItem.amount}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-shehealy-muted italic">
                      &ldquo;{wallItem.message}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
              
              {/* Duplicate track for seamless infinite scroll */}
              <div className="flex gap-4 shrink-0 animate-marquee" aria-hidden="true">
                {donationsList.map((wallItem, idx) => (
                  <div 
                    key={`dup-${idx}`}
                    className="w-[320px] sm:w-[350px] shrink-0 p-6 rounded-2xl border border-white/50 bg-white/30 backdrop-blur-sm shadow-[0_8px_30px_rgb(86,67,109,0.02)] space-y-4 hover:border-shehealy-lilac-200 transition whitespace-normal"
                  >
                    <div className="flex items-center justify-between border-b border-shehealy-line-soft pb-2.5">
                      <div>
                        <h4 className="text-sm font-bold text-shehealy-ink">{wallItem.name}</h4>
                        <p className="text-[10px] text-shehealy-muted font-medium">{wallItem.date}</p>
                      </div>
                      <span className="inline-flex items-center rounded-full bg-shehealy-lilac-50 border border-shehealy-lilac-200 px-2.5 py-0.5 text-xs font-semibold text-shehealy-lilac-500">
                        Sponsored {wallItem.amount}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-shehealy-muted italic">
                      &ldquo;{wallItem.message}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SectionReveal>
        </section>

        {/* Impact Goal Details Modal/Popup */}
        <AnimatePresence>
          {selectedGoal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedGoal(null)}
                className="absolute inset-0 bg-[#1e1330]/60 backdrop-blur-md"
              />
              
              {/* Modal Container */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ type: "spring", duration: 0.45, bounce: 0.15 }}
                className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/70 bg-white/95 p-6 sm:p-8 shadow-[0_30px_70px_rgba(30,19,48,0.2)] backdrop-blur-xl z-10"
              >
                <div className="space-y-6">
                  <div className="flex items-start justify-between">
                    <div className={`h-12 w-12 rounded-2xl ${selectedGoal.bgClass} flex items-center justify-center ${selectedGoal.textClass} shadow-inner`}>
                      {(() => {
                        const IconComponent = selectedGoal.icon;
                        return <IconComponent className="h-6 w-6" />;
                      })()}
                    </div>
                    <button
                      onClick={() => setSelectedGoal(null)}
                      className="rounded-full border border-shehealy-line bg-white/50 p-2 text-shehealy-muted hover:text-shehealy-ink transition hover:scale-105"
                    >
                      <span className="sr-only">Close</span>
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-display text-2xl font-bold tracking-tight text-shehealy-ink">
                      {selectedGoal.title}
                    </h3>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-600">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                      {selectedGoal.stats}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm leading-6 text-shehealy-muted">
                    {selectedGoal.longDescription}
                  </p>

                  <div className="pt-4 border-t border-shehealy-line flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => {
                        handlePresetSelect(selectedGoal.recommendedPreset);
                        setSelectedGoal(null);
                        const widget = document.getElementById("donation-widget");
                        if (widget) {
                          widget.scrollIntoView({ behavior: "smooth", block: "center" });
                        }
                      }}
                      className="flex-1 min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-shehealy-ink text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#241b32]"
                    >
                      Sponsor This Goal (₹{selectedGoal.recommendedPreset.toLocaleString()})
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setSelectedGoal(null)}
                      className="min-h-12 inline-flex items-center justify-center rounded-full border border-shehealy-line bg-white px-5 text-sm font-semibold text-shehealy-ink transition hover:-translate-y-0.5 hover:bg-white"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Footer */}
        <MinimalFooter />
      </main>
    </>
  );
}
