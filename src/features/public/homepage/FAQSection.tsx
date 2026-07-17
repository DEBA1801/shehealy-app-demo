"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const faqs = [
  {
    question: "What makes SheHealy different from other mental health apps?",
    answer: [
      "Most mental health apps treat symptoms — anxiety, depression, burnout. SheHealy addresses the root cause. Our clinical approach is grounded in the science of female neurobiology: women's mental health is deeply connected to feeling heard, received, and emotionally safe. EIVA, our AI companion, is specifically designed around this insight — not as a generic chatbot, but as a clinically informed emotional support system built for women.",
    ],
  },
  {
    question: "Who is EIVA and can I trust her with my feelings?",
    answer: [
      "EIVA stands for Emotionally Intelligent Virtual Assistant. She is available 24 hours a day, seven days a week -non-judgmental, fully confidential, and designed to listen before she responds. EIVA will never dismiss what you feel or rush you toward a solution. She reflects, validates, and gently guides you deeper into understanding yourself. She is not a therapist, but she is the safest first conversation many women have ever had about how they truly feel.",
      "EIVA is currently available in form of Virtual Chat Bot with empathetic humanly interactions.",
      "Physical EIVA is a product design, currently in ideation form and seeking market interest.",
    ],
  },
  {
    question: "Are the healers on SheHealy actually qualified?",
    answer: [
      "Yes -every healer on SheHealy is a licensed professional. Our network includes psychiatrists, clinical psychologists, counselors, Listeners and women's Emotional health Specialists - each registered with their respective regulatory bodies including the National Medical Commission, Rehabilitation Council of India, and equivalent authorities. Credentials are verified before onboarding and displayed transparently on each healer's profile.",
    ],
  },
  {
    question: "Is everything I share completely confidential?",
    answer: [
      "Absolutely. Your conversations with EIVA and your consultations with healers are strictly confidential under the Mental Healthcare Act 2017 and SheHealy's Privacy Policy. Patient’s data is highly secured under India's Digital Personal Data Protection Act (DPDPA), 2023 and The General Data Protection Regulation (GDPR) which is the European Union’s landmark data privacy law.",
      "We will never share your personal information with family members, employers, or third parties without your explicit written consent. The only exception, consistent with clinical ethics globally, is if there is an immediate risk to your life or the life of others — in which case appropriate support will be arranged.",
    ],
  },
  {
    question:
      "I am not sure I have a mental health condition. Can I still use SheHealy?",
    answer: [
      "You do not need a diagnosis to use SheHealy. Most women who come to us are not in crisis -they are overwhelmed, exhausted, emotionally drained, or simply carrying more than anyone around them realises. You do not need to label what you are feeling to deserve support. EIVA is designed for exactly this space — the in-between moments where something feels wrong but you cannot quite name it yet.",
    ],
  },
  {
    question: "What happens during a consultation with a healer?",
    answer: [
      "Your first consultation is a 50-60 minute confidential video session with your matched healer. There is no pressure to share everything at once. Your healer will listen, ask gentle questions, and work with you to understand what you are carrying and what kind of support would help most. If you have completed EIVA's PHQ-9 or GAD-7 screening, your healer receives a sensitive summary to help them meet you where you are from the very first session.",
    ],
  },
  {
    question: "What if I am in crisis or having thoughts of self-harm?",
    answer: [
      "Please reach out to a crisis helpline immediately. SheHealy is not an emergency service, but we take your safety seriously. If EIVA detects signs of crisis in a conversation, she will immediately share crisis support numbers including iCall at 9152987821 and Vandrevala Foundation at 1860-2662-345. If you are in immediate danger, please call emergency services at 112.",
    ],
  },
  {
    question:
      "Can I use SheHealy if I have never tried therapy before and feel nervous about it?",
    answer: [
      "Yes –and you are exactly who SheHealy was built for. Many women who come to us have never spoken to anyone about how they feel. Starting with EIVA requires no commitment, no appointment, and no judgment. You can share as little or as much as you choose. When and if you feel ready to speak to a healer, we will match you with someone whose specialisation fits what you are going through. You move at your own pace always.",
    ],
  },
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
      <div className="mx-auto max-w-5xl">
        <div className="text-center mb-12 sm:mb-16">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
            FAQs
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl text-balance">
            Answers to a few commonly asked questions
          </h2>
          <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg max-w-2xl mx-auto text-pretty">
            Everything you need to know about SheHealy.
          </p>
        </div>

        <div className="mx-auto max-w-4xl space-y-4">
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
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${index}`}
                  className="w-full cursor-pointer flex items-center justify-between gap-4 p-6 text-left font-display text-lg font-semibold text-shehealy-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-shehealy-lilac-500"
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
                      <div
                        id={`faq-answer-${index}`}
                        className="space-y-4 px-6 pb-6 text-sm leading-7 text-shehealy-muted sm:text-base sm:leading-8"
                      >
                        {faq.answer.map((paragraph) => (
                          <p key={paragraph}>{paragraph}</p>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </SectionReveal>
  );
}
