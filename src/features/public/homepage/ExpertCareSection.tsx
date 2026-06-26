"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { SectionReveal } from "@/src/features/public/homepage/SectionReveal";

const experts = [
  {
    name: "Dr. Neha Mehta",
    role: "Clinical Psychologist",
    image: "/images/experts/dr_neha_mehta.png"
  },
  {
    name: "Dr. Pooja Verma",
    role: "Counseling Psychologist",
    image: "/images/experts/dr_pooja_verma.png"
  },
  {
    name: "Shruti Malhotra",
    role: "Wellness Coach",
    image: "/images/experts/shruti_malhotra.png"
  },
  {
    name: "Ankita Singh",
    role: "Relationship Expert",
    image: "/images/experts/ankita_singh.png"
  },
  {
    name: "Riya Kapoor",
    role: "Child Psychologist",
    image: "/images/experts/riya_kapoor.png"
  },
  {
    name: "Dr. Kavya Iyer",
    role: "Psychiatrist",
    image: "/images/experts/dr_kavya_iyer.png"
  }
];

export function ExpertCareSection() {
  return (
    <SectionReveal
      as="section"
      className="relative overflow-hidden px-6 py-24 sm:px-8 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-16">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.28em] text-shehealy-lilac-500">
              Our Experts
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[1.0] tracking-[-0.05em] text-shehealy-ink sm:text-5xl lg:text-6xl">
              Expert care for every mind.
            </h2>
            <p className="mt-6 text-base leading-8 text-shehealy-muted sm:text-lg">
              Our team of psychologists, wellness experts and coaches are here to support you.
            </p>
          </div>
          <div>
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/healers"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-shehealy-line bg-white/80 px-6 text-sm font-semibold text-shehealy-ink transition hover:bg-white"
              >
                View All Experts
              </Link>
            </motion.div>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {experts.map((expert, index) => (
            <motion.div
              key={expert.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.08 }}
              className="flex flex-col h-full rounded-[2.2rem] border border-white/60 bg-white/70 shadow-[0_16px_45px_rgba(114,92,149,0.06)] backdrop-blur-xl overflow-hidden text-center group"
            >
              <div className="relative h-64 w-full overflow-hidden bg-shehealy-lilac-100">
                <Image
                  src={expert.image}
                  alt={expert.name}
                  fill
                  sizes="(min-width: 1200px) 16vw, (min-width: 992px) 33vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex-1 flex flex-col justify-between p-6">
                <div>
                  <h3 className="font-display text-lg font-semibold text-shehealy-ink leading-tight">
                    {expert.name}
                  </h3>
                  <p className="mt-2 text-xs font-semibold text-shehealy-muted uppercase tracking-wider">
                    {expert.role}
                  </p>
                </div>
                <div className="mt-6">
                  <Link
                    href={`/auth?next=/healie/healers&type=healie`}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-shehealy-rose-300 px-4 text-xs font-semibold text-shehealy-rose-text shadow-sm transition hover:bg-shehealy-rose-200"
                  >
                    Book Session
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionReveal>
  );
}
