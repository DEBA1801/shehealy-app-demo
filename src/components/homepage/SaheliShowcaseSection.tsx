"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

type ShowcaseMessage = {
  id: string;
  sender: "assistant" | "patient";
  label: string;
  content: string;
};

type StoryMoment = {
  eyebrow: string;
  title: string;
  body: string;
};

const messages: ShowcaseMessage[] = [
  {
    id: "m1",
    sender: "assistant",
    label: "Saheli",
    content:
      "Hi, I’m Saheli. You can take your time here. What has been feeling the heaviest lately?",
  },
  {
    id: "m2",
    sender: "patient",
    label: "You",
    content:
      "I’ve been feeling anxious for weeks, and I can’t explain it properly to anyone.",
  },
  {
    id: "m3",
    sender: "assistant",
    label: "Saheli",
    content:
      "That sounds exhausting. You do not need perfect words for it to matter. I’m listening.",
  },
  {
    id: "m4",
    sender: "assistant",
    label: "Saheli",
    content:
      "We can slow this down together, notice patterns, and explore small next steps that feel manageable.",
  },
  {
    id: "m5",
    sender: "assistant",
    label: "Saheli",
    content:
      "If it keeps feeling intense, I can also help guide you toward a SheHealy doctor for deeper support.",
  },
];

const storyMoments: StoryMoment[] = [
  {
    eyebrow: "A quieter beginning",
    title: "Opening up should feel safe before it feels clinical.",
    body: "Saheli creates a softer first step. No pressure to explain everything perfectly, just a calm place to begin.",
  },
  {
    eyebrow: "Validation first",
    title: "The conversation meets you where you are.",
    body: "Instead of rushing into advice, the experience reflects what you are feeling and helps you put language around it.",
  },
  {
    eyebrow: "A guided next step",
    title: "From private reflection to real support, gently.",
    body: "As the chat unfolds, the path becomes clearer: keep exploring with Saheli or move toward a SheHealy doctor when you are ready.",
  },
];

export function SaheliShowcaseSection() {
  const prefersReducedMotion = useReducedMotion();

  const revealTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <section className="relative overflow-x-clip bg-[linear-gradient(180deg,#fffafc_0%,#f7f1fb_42%,#efe4f5_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_16%,rgba(255,240,246,0.9),transparent_24%),radial-gradient(circle_at_82%_18%,rgba(226,206,255,0.62),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.4),rgba(246,238,251,0.24))]" />
        <motion.div
          animate={
            prefersReducedMotion ? undefined : { y: [0, -14, 0], x: [0, 8, 0] }
          }
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-[-7rem] top-16 h-72 w-72 rounded-full bg-shehealy-rose-200/55 blur-3xl"
        />
        <motion.div
          animate={
            prefersReducedMotion ? undefined : { y: [0, 18, 0], x: [0, -10, 0] }
          }
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-[-8rem] top-24 h-80 w-80 rounded-full bg-shehealy-lilac-300/50 blur-3xl"
        />
      </div>

      <div className="relative mx-auto grid w-full max-w-7xl gap-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-start">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
          transition={revealTransition}
          className="relative z-10 max-w-2xl"
        >
          <div className="mt-8 max-w-xl">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Meet Saheli
            </p>
            <h2 className="mt-5 font-display text-5xl font-semibold leading-[0.9] tracking-[-0.07em] text-shehealy-ink sm:text-6xl lg:text-[5.2rem]">
              A softer first conversation.
            </h2>
          </div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
            transition={{
              ...revealTransition,
              delay: prefersReducedMotion ? 0 : 0.08,
            }}
            className="mt-10 overflow-hidden rounded-[2.4rem] border border-[rgba(110,86,147,0.12)] bg-[linear-gradient(160deg,rgba(255,255,255,0.88),rgba(248,240,252,0.82))] p-7 shadow-[0_30px_90px_rgba(102,79,141,0.12)] backdrop-blur-xl sm:p-8"
          >
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Pull Quote
            </p>
            <p className="mt-5 font-display text-3xl font-medium leading-[1.02] tracking-[-0.05em] text-shehealy-ink sm:text-4xl">
              “You do not need perfect words for your feelings to matter.”
            </p>
          </motion.div>

          <div className="mt-10 space-y-4">
            {storyMoments.map((moment, index) => (
              <motion.div
                key={moment.title}
                initial={prefersReducedMotion ? false : { opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
                transition={{
                  ...revealTransition,
                  delay: prefersReducedMotion ? 0 : 0.1 + index * 0.08,
                }}
                className="grid gap-4 border-t border-[rgba(91,73,124,0.1)] py-4 sm:grid-cols-[auto_1fr] sm:items-start"
              >
                <div className="font-display text-2xl font-semibold tracking-[-0.05em] text-shehealy-lilac-500 sm:text-3xl">
                  0{index + 1}
                </div>
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                    {moment.eyebrow}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-[-0.04em] text-shehealy-ink">
                    {moment.title}
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-shehealy-muted sm:text-base">
                    {moment.body}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
          transition={{
            ...revealTransition,
            delay: prefersReducedMotion ? 0 : 0.12,
          }}
          className="relative z-10"
        >
          <div className="relative mx-auto w-full max-w-[42rem]">
            <motion.div
              animate={
                prefersReducedMotion ? undefined : { rotate: [-3, -1, -3] }
              }
              transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-4 top-14 hidden h-44 w-44 rounded-[2rem] border border-white/60 bg-white/55 shadow-[0_18px_50px_rgba(108,83,146,0.12)] backdrop-blur-lg lg:block"
            >
              <div className="flex h-full flex-col justify-between p-5">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                  Private
                </span>
                <p className="font-display text-2xl font-semibold leading-tight tracking-[-0.04em] text-shehealy-ink">
                  Calm enough to begin.
                </p>
              </div>
            </motion.div>

            <motion.div
              animate={
                prefersReducedMotion ? undefined : { rotate: [2.2, 0.8, 2.2] }
              }
              transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-2 bottom-10 hidden w-56 rounded-[2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,249,252,0.9),rgba(248,240,252,0.78))] p-5 shadow-[0_20px_55px_rgba(108,83,146,0.12)] backdrop-blur-lg lg:block"
            >
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Guiding principle
              </p>
              <p className="mt-4 text-sm leading-7 text-shehealy-muted">
                Saheli reflects first, clarifies second, and only then suggests
                the next step.
              </p>
            </motion.div>

            <div className="absolute inset-x-14 bottom-3 h-28 rounded-full bg-shehealy-lilac-300/18 blur-3xl" />

            <div className="relative overflow-hidden rounded-[3rem] border border-white/70 bg-white/72 p-4 shadow-[0_38px_110px_rgba(107,88,143,0.18)] backdrop-blur-2xl sm:p-5">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,229,239,0.7),transparent_22%),radial-gradient(circle_at_bottom_left,rgba(220,204,255,0.76),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.84),rgba(248,242,255,0.92))]" />

              <div className="relative overflow-hidden rounded-[2.2rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,252,253,0.96),rgba(250,244,255,0.98))]">
                <div className="border-b border-[rgba(112,92,149,0.08)] px-5 py-4 sm:px-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-shehealy-lilac-500">
                        SheHealy Saheli
                      </p>
                      <h3 className="mt-1 font-display text-3xl font-semibold tracking-[-0.05em] text-shehealy-ink">
                        Guided conversation
                      </h3>
                    </div>
                    <span className="hidden rounded-full border border-white/70 bg-white/75 px-4 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-shehealy-lilac-500 shadow-sm sm:inline-flex">
                      01 / 03
                    </span>
                  </div>
                </div>

                <div className="space-y-4 px-4 py-5 sm:px-6 sm:py-6">
                  {messages.map((message, index) => {
                    const isAssistant = message.sender === "assistant";

                    return (
                      <motion.div
                        key={message.id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, y: 22, filter: "blur(6px)" }
                        }
                        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
                        transition={{
                          ...revealTransition,
                          delay: prefersReducedMotion ? 0 : 0.08 + index * 0.06,
                        }}
                        className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`w-full max-w-[31rem] rounded-[1.55rem] px-4 py-4 shadow-sm sm:px-5 ${
                            isAssistant
                              ? "border border-[rgba(174,135,239,0.14)] bg-[#fff3fb] text-shehealy-ink"
                              : "bg-[#31293f] text-white"
                          }`}
                        >
                          <span
                            className={`mb-2 block text-[0.72rem] font-semibold uppercase tracking-[0.18em] ${
                              isAssistant
                                ? "text-shehealy-lilac-500"
                                : "text-white/70"
                            }`}
                          >
                            {message.label}
                          </span>
                          <p className="text-sm leading-7 sm:text-[0.96rem]">
                            {message.content}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="border-t border-[rgba(112,92,149,0.08)] px-5 py-5 sm:px-6">
                  <div className="flex flex-col gap-4 rounded-[1.6rem] bg-[linear-gradient(135deg,rgba(247,239,255,0.92),rgba(255,245,250,0.92))] px-5 py-5 shadow-inner sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                        When you’re ready
                      </p>
                      <p className="mt-2 max-w-md text-sm leading-7 text-shehealy-muted">
                        Start privately with Saheli, then move toward deeper
                        support whenever you want to.
                      </p>
                    </div>
                    <Link
                      href="/saheli-session"
                      className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-shehealy-ink transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(107,88,143,0.14)]"
                    >
                      Open Saheli
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
