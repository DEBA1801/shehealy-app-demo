"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const faqs = [
  {
    question: "Who is EIVA?",
    answer: "EIVA is an Emotionally Intelligent Virtual Assistant designed by SheHealy to offer friendly, secure, and non-judgmental support. EIVA can help you reflect, track moods, and guide you towards professional resources when needed."
  },
  {
    question: "How does EIVA work?",
    answer: "EIVA uses advanced, secure conversational AI to chat with you about your feelings. You can type freely or follow guided exercises. It adapts to your answers to offer validation, exercises, or suggest connecting with a certified human healer."
  },
  {
    question: "Can I talk to a therapist?",
    answer: "Yes, SheHealy provides direct access to qualified, verified psychologists and psychiatrists. You can browse expert profiles and schedule consultation slots directly through our healer directory."
  },
  {
    question: "Is my data private?",
    answer: "Your privacy is our priority. All conversations with EIVA and consultations with experts are 100% confidential and encrypted. We do not sell or share your personal data with third parties."
  },
  {
    question: "How much does a consultation cost?",
    answer: "Costs vary depending on the chosen expert and session type. Rates are transparently displayed on each healer's profile before booking, and we also offer sliding scales or promotional discounts when available."
  },
  {
    question: "Is SheHealy only for women?",
    answer: "SheHealy is designed with a women-first approach, prioritizing issues, hormonal transitions, life chapters, and social realities commonly experienced by women. However, anyone seeking empathetic, specialized mental health support is welcome."
  },
  {
    question: "Can I use SheHealy without booking therapy?",
    answer: "Absolutely. You are welcome to use EIVA, mood tracking tools, guided reflections, and self-care resources independently for daily support without ever needing to schedule a consultation."
  }
];

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div className="max-w-md">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              FAQs
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Your Questions, <br />Answered
            </h2>
            <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
              Everything you need to know about SheHealy.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              return (
                <div
                  key={faq.question}
                  className="rounded-[1.8rem] border border-white/60 bg-white/70 shadow-[0_10px_35px_rgba(114,92,149,0.04)] backdrop-blur-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggle(index)}
                    className="w-full flex items-center justify-between gap-4 p-6 text-left font-display text-lg font-semibold text-shehealy-ink focus:outline-none"
                  >
                    <span>{faq.question}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-shehealy-lilac-100 text-shehealy-lilac-500 transition-colors duration-200">
                      {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: "easeInOut" }}
                      >
                        <div className="px-6 pb-6 text-sm leading-7 text-shehealy-muted">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
