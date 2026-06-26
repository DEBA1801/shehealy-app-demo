"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const testimonials = [
  {
    quote: "EIVA helped me pause before spiraling into overthinking.",
    name: "Ananya",
    age: 27,
    city: "Bangalore",
    image: "/images/stories/ananya.png"
  },
  {
    quote: "For the first time, emotional support felt approachable.",
    name: "Meghna",
    age: 32,
    city: "Pune",
    image: "/images/stories/meghna.png"
  },
  {
    quote: "I finally started prioritizing myself.",
    name: "Ritika",
    age: 29,
    city: "Delhi",
    image: "/images/stories/ritika.png"
  }
];

export function TestimonialsSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32 bg-[radial-gradient(circle_at_bottom_right,rgba(253,239,247,0.4),transparent_30%)]"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Testimonials
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Real women. <br />Real journeys.
            </h2>
            <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg max-w-md">
              Stories from women who chose to prioritize themselves.
            </p>
            <div className="mt-8">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/auth?type=healie"
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-shehealy-ink px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#241b32]"
                >
                  Read More Stories
                </Link>
              </motion.div>
            </div>
          </div>

          <div className="space-y-6">
            {testimonials.map((item, index) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="flex items-center gap-6 p-6 rounded-[2.2rem] border border-white/60 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.06)] backdrop-blur-xl"
              >
                <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-full border-2 border-shehealy-rose-200">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="72px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1">
                  <p className="font-display text-lg font-medium leading-relaxed italic text-shehealy-ink">
                    “{item.quote}”
                  </p>
                  <p className="mt-2 text-sm font-semibold text-shehealy-muted">
                    {item.name}, {item.age} <span className="mx-1 text-shehealy-lilac-300">•</span> {item.city}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </SectionReveal>
  );
}
