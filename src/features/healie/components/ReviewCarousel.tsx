'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import styles from './ReviewCarousel.module.css';

type Review = {
  text: string;
  author: string;
  location: string;
};

const DEFAULT_REVIEWS: Review[] = [
  {
    text: "I have been taking sessions for three months for myself: work issues, stress, anxiety, and a lot of unwanted thoughts. The sessions are very effective and helped me relax and find balance. Thank you!",
    author: "Aarav Nair",
    location: "Assam"
  },
  {
    text: "Deciding to seek help was hard, but this therapist made me feel safe and heard from day one. I've gained so much clarity on my relationship and personal boundaries.",
    author: "Ananya Sharma",
    location: "Delhi"
  },
  {
    text: "The tools and strategies provided during our therapy sessions helped me manage my panic attacks and work anxiety. Highly recommend their compassionate approach.",
    author: "Divya Patel",
    location: "Mumbai"
  },
  {
    text: "She has helped me navigate through a tough transition in my career. Extremely supportive, insightful, and always grounding.",
    author: "Amit Verma",
    location: "Bengaluru"
  },
  {
    text: "It's rare to find someone who actually listens without prejudice. My sessions here have been incredibly healing and grounding.",
    author: "Sneha Rao",
    location: "Chennai"
  },
  {
    text: "Therapy helped me understand my behavior patterns and built up my self-esteem. Highly recommended healer!",
    author: "Kabir Malhotra",
    location: "Pune"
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
    <div className={styles.crumpledCard}>
      <div className={styles.cardContent}>
        <p className={styles.reviewText}>"{review.text}"</p>
        
        <div className={styles.footerRow}>
          <div className={styles.authorCol}>
            <span className={styles.author}>{review.author}</span>
            <span className={styles.location}>{review.location}</span>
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
    </div>
  );
}
