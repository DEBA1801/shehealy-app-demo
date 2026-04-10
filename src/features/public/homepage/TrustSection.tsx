'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';

import { type TrustPoint, trustPoints } from '@/src/features/public/homepage/content';
import { homepageEase } from '@/src/features/public/homepage/motion';
import { SectionReveal } from '@/src/features/public/homepage/SectionReveal';

export function TrustSection() {
  const [activeTrustPoint, setActiveTrustPoint] = useState<TrustPoint | null>(null);

  useEffect(() => {
    if (!activeTrustPoint) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveTrustPoint(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeTrustPoint]);

  return (
    <>
      <SectionReveal
        as="section"
        id="trust"
        className="bg-[linear-gradient(180deg,#f2eaf8_0%,#f7f2fb_100%)] px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
          <div className="max-w-xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Trust
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Because You Deserve to Be Heard, Not Judged
            </h2>
            <p className="mt-7 text-base leading-8 text-shehealy-muted sm:text-lg">
              Trust should read like a quiet assurance. This layout frames the proofs as a
              composed set of reasons to feel safe here.
            </p>

            <div className="mt-8 rounded-[2rem] border border-white/65 bg-white/68 p-6 shadow-[0_18px_55px_rgba(114,92,149,0.08)] backdrop-blur-xl">
              <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                Quiet promise
              </p>
              <p className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.04em] text-shehealy-ink">
                You will not be dismissed here.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {trustPoints.map((point, index) => (
              <SectionReveal
                key={point.label}
                delay={0.06 * index}
                className="rounded-[1.9rem] border border-white/50 bg-white/72 shadow-[0_14px_40px_rgba(114,92,149,0.08)] backdrop-blur-lg"
              >
                <motion.button
                  type="button"
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.24 }}
                  onClick={() => setActiveTrustPoint(point)}
                  className="flex h-full w-full cursor-pointer flex-col items-start px-5 py-6 text-left text-shehealy-lilac-500 transition duration-300 hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <motion.div
                    whileHover={{
                      scale: 1.08,
                      rotate: [0, -4, 4, 0],
                      boxShadow: '0 14px 30px rgba(174, 135, 239, 0.22)',
                    }}
                    transition={{ duration: 0.35 }}
                    className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-shehealy-lilac-100 text-current shadow-sm"
                  >
                    {point.icon}
                  </motion.div>
                  <p className="text-sm font-semibold leading-7 text-shehealy-ink">{point.label}</p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-shehealy-lilac-500">
                    Tap to explore
                  </p>
                </motion.button>
              </SectionReveal>
            ))}
          </div>
        </div>
      </SectionReveal>

      <AnimatePresence>
        {activeTrustPoint ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(32,24,44,0.46)] px-4 py-8 backdrop-blur-md"
            onClick={() => setActiveTrustPoint(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.28, ease: homepageEase }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="trust-modal-title"
              className="relative w-full max-w-2xl overflow-hidden rounded-[2.3rem] border border-white/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(248,240,252,0.94))] shadow-[0_28px_90px_rgba(49,41,63,0.24)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,232,241,0.8),transparent_24%),radial-gradient(circle_at_bottom_left,rgba(221,205,255,0.72),transparent_30%)]" />
              <div className="relative px-6 py-6 sm:px-8 sm:py-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-shehealy-lilac-500">
                      Trust detail
                    </p>
                    <h3
                      id="trust-modal-title"
                      className="mt-3 font-display text-3xl font-semibold leading-tight tracking-[-0.05em] text-shehealy-ink sm:text-4xl"
                    >
                      {activeTrustPoint.modalTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTrustPoint(null)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-white/75 text-shehealy-ink shadow-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400"
                    aria-label="Close trust detail"
                  >
                    <span className="text-xl leading-none">×</span>
                  </button>
                </div>

                <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
                  {activeTrustPoint.modalBody}
                </p>

                <div className="mt-8 space-y-3">
                  {activeTrustPoint.modalHighlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="rounded-[1.4rem] border border-white/65 bg-white/62 px-4 py-4 shadow-sm backdrop-blur-md"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-shehealy-lilac-400" />
                        <p className="text-sm leading-7 text-shehealy-muted sm:text-base">
                          {highlight}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-6 text-shehealy-muted">
                    This is how SheHealy turns reassurance into something people can
                    actually feel while they browse.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTrustPoint(null)}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-shehealy-ink px-5 text-sm font-semibold text-white transition duration-300 hover:bg-[#241b32]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
