'use client';

import { motion } from 'framer-motion';
import { useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

import { homepageEase } from '@/src/features/public/homepage/motion';

type SectionRevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section';
  id?: string;
};

export function SectionReveal({
  children,
  className,
  delay = 0,
  as = 'div',
  id,
}: SectionRevealProps) {
  const MotionTag = as === 'section' ? motion.section : motion.div;
  const prefersReducedMotion = useReducedMotion();

  return (
    <MotionTag
      id={id}
      className={className}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 26, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.72, ease: homepageEase, delay }}
    >
      {children}
    </MotionTag>
  );
}
