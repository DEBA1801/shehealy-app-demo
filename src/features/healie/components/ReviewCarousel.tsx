'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import styles from './ReviewCarousel.module.css';

type Review = {
  text: string;
  author: string;
  location: string;
  avatar: string;
};

const DEFAULT_REVIEWS: Review[] = [
  {
    text: "I have been taking weekly therapy sessions for three months to cope with overwhelming work stress, anxiety, and persistent negative thoughts. The compassionate guidance I received helped me develop practical coping mechanisms, allowing me to finally relax and restore balance in both my career and personal life. I'm deeply grateful for the shift this has brought.",
    author: "Aditi Nair",
    location: "Assam",
    avatar: "/images/testimonials/aisha-iyer-generated.png"
  },
  {
    text: "Deciding to seek help for my mental well-being was incredibly hard, but she created a space where I felt entirely safe, heard, and validated from our very first conversation. Over the last few months, I have gained immense clarity on navigating complex relationships, communicating effectively, and establishing healthy personal boundaries.",
    author: "Ananya Sharma",
    location: "Delhi",
    avatar: "/images/stories/ananya.png"
  },
  {
    text: "The actionable tools, breathing exercises, and cognitive strategies shared during our sessions have completely transformed how I manage sudden panic attacks and daily work-related anxiety. I highly recommend her warm, non-judgmental, and highly compassionate approach to mental health care.",
    author: "Divya Patel",
    location: "Mumbai",
    avatar: "/images/testimonials/divya-sen-generated.png"
  },
  {
    text: "Navigating a major, high-stress transition in my career felt incredibly overwhelming. She was a constant anchor, offering extremely supportive, insightful, and grounding perspectives that helped me rebuild my confidence and make key decisions with complete clarity.",
    author: "Amrita Verma",
    location: "Bengaluru",
    avatar: "/images/stories/meghna.png"
  },
  {
    text: "It is so rare to find a practitioner who truly listens without an ounce of judgment or prejudice. Every single session has been an incredibly healing and grounding experience, allowing me to unpack years of suppressed emotion in a gentle, paced manner.",
    author: "Sneha Rao",
    location: "Chennai",
    avatar: "/images/testimonials/priya-nair-generated.png"
  },
  {
    text: "Our therapy sessions helped me unravel complex behavioral patterns and understand the root causes of my self-doubt. By working through these insights, I've built up my self-esteem and learned to value my own voice. She is an absolutely exceptional healer!",
    author: "Kavya Malhotra",
    location: "Pune",
    avatar: "/images/stories/ritika.png"
  }
];

export default function ReviewCarousel({ healerName }: { healerName: string }) {
  const [index, setIndex] = useState(0);

  const prev = () => {
    setIndex((curr) => (curr === 0 ? DEFAULT_REVIEWS.length - 1 : curr - 1));
  };

  const next = () => {
    setIndex((curr) => (curr === DEFAULT_REVIEWS.length - 1 ? 0 : curr + 1));
  };

  const review = DEFAULT_REVIEWS[index];

  return (
    <section className={styles.crumpledCard} aria-label={`Reviews for ${healerName}`}>
      <div className={styles.cardContent} aria-live="polite">
        <p className={styles.reviewText}>"{review.text}"</p>
        
        <div className={styles.footerRow}>
          <div className={styles.authorInfo}>
            <div className={styles.avatar}>
              <Image
                src={review.avatar}
                alt={`${review.author} portrait`}
                fill
                sizes="44px"
                className={styles.avatarImage}
              />
            </div>
            <div className={styles.authorCol}>
              <span className={styles.author}>{review.author}</span>
              <span className={styles.location}>{review.location}</span>
            </div>
          </div>
          
          <div className={styles.navButtons}>
            <button className={styles.navButton} onClick={prev} aria-label="Previous review">
              <ChevronLeft size={16} />
            </button>
            <button className={styles.navButton} onClick={next} aria-label="Next review">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
