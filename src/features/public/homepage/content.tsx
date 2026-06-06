import type { ReactNode } from "react";

export type HomepageStep = {
  number: string;
  title: string;
  description: string;
  href: string;
};

export type TrustPoint = {
  label: string;
  modalTitle: string;
  modalBody: string;
  modalHighlights: string[];
  icon: ReactNode;
};

export type ShowcaseMessage = {
  id: string;
  sender: "assistant" | "patient";
  label: string;
  content: string;
};

export type StoryMoment = {
  eyebrow: string;
  title: string;
  body: string;
};

function WomenFirstIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
      <path
        d="M12 13.25a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 13.25v6m-2.5-3H14.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function VerifiedProfessionalsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
      <path
        d="m9.25 12 1.75 1.75 3.75-4.25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 3.75 18.25 6v5.63c0 4-2.74 6.57-6.25 8.62-3.51-2.05-6.25-4.62-6.25-8.62V6L12 3.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PrivateIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
      <path
        d="M8.25 10V8.75a3.75 3.75 0 1 1 7.5 0V10"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect
        x="5.75"
        y="10"
        width="12.5"
        height="9.5"
        rx="2.25"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M12 13.5v2.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ComfortableIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
      <path
        d="M7.25 12.25c.9 1.73 2.5 3 4.75 3s3.85-1.27 4.75-3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M9 9.5h.01M15 9.5h.01"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M12 20.25c4.56 0 8.25-3.69 8.25-8.25S16.56 3.75 12 3.75 3.75 7.44 3.75 12 7.44 20.25 12 20.25Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function CoversMoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-9 w-9">
      <path
        d="M12 19.25s-5.75-3.46-5.75-8.32a3.3 3.3 0 0 1 5.75-2.12 3.3 3.3 0 0 1 5.75 2.12c0 4.86-5.75 8.32-5.75 8.32Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const homepageSteps: HomepageStep[] = [
  {
    number: "01",
    title: "Share What You’re Going Through",
    description: "Answer a few simple questions so we understand you better.",
    href: "/Eiva-session",
  },
  {
    number: "02",
    title: "Get Matched with the Right Expert",
    description: "We connect you with a doctor who truly fits your needs.",
    href: "/auth?next=/patient/doctors&type=patient",
  },
  {
    number: "03",
    title: "Talk Freely, Heal Gradually",
    description:
      "Have meaningful conversations at your own pace and in complete privacy.",
    href: "/auth?type=patient",
  },
];

export const trustPoints: TrustPoint[] = [
  {
    label: "Women-first approach",
    modalTitle: "Care built around women’s emotional realities",
    modalBody:
      "SheHealy is designed around the way many women actually experience emotional distress: quietly, gradually, and often while still holding everything else together.",
    modalHighlights: [
      "The tone is calmer and more validating from the very first interaction.",
      "The experience is built to reduce shame, pressure, and emotional self-editing.",
      "Support is framed around being understood, not judged or rushed.",
    ],
    icon: <WomenFirstIcon />,
  },
  {
    label: "Verified professionals",
    modalTitle: "Support from trusted, qualified professionals",
    modalBody:
      "When someone moves from Eiva into deeper care, the next step should feel credible and reassuring. Trust matters more when a user is already emotionally vulnerable.",
    modalHighlights: [
      "Professionals are presented as thoughtful, human, and dependable.",
      "The journey from first conversation to expert support feels intentional.",
      "Care is positioned as guided by real expertise, not generic advice.",
    ],
    icon: <VerifiedProfessionalsIcon />,
  },
  {
    label: "100% private",
    modalTitle: "Privacy that protects emotional honesty",
    modalBody:
      "People open up differently when they feel safe. Privacy is not only a security promise here, it is a design principle that makes honesty easier.",
    modalHighlights: [
      "The experience encourages reflection without the feeling of being exposed.",
      "Eiva offers a gentler first step before a user shares more with others.",
      "The overall product language reinforces discretion, safety, and personal control.",
    ],
    icon: <PrivateIcon />,
  },
  {
    label: "Comfortable experience",
    modalTitle: "A calmer interface changes how support feels",
    modalBody:
      "Comfort is part of the therapeutic experience. The design should lower friction, soften the emotional temperature, and make the first step feel possible.",
    modalHighlights: [
      "Spacing, copy tone, and pacing are meant to reduce overwhelm.",
      "The interface favors warmth and clarity over clinical heaviness.",
      "Every step is designed to feel gentle enough to continue.",
    ],
    icon: <ComfortableIcon />,
  },
  {
    label: "Covers anxiety, stress, relationships, burnout",
    modalTitle: "Support for the things people struggle to explain",
    modalBody:
      "Many women arrive without a neat label for what they are feeling. The experience should make room for anxiety, stress, burnout, relationship pain, and the in-between emotions that are harder to name.",
    modalHighlights: [
      "Users do not need the perfect vocabulary to begin.",
      "The language acknowledges a wider range of emotional strain.",
      "The flow makes it easier to move from confusion toward clarity.",
    ],
    icon: <CoversMoreIcon />,
  },
];

export const relatabilityStatements = [
  "I feel anxious but don’t know why.",
  "I can’t talk about this with family.",
  "I’m tired, but I can’t rest.",
  "I feel stuck in my own thoughts.",
  "I just want someone to understand me.",
];

export const EivaMessages: ShowcaseMessage[] = [
  {
    id: "m1",
    sender: "assistant",
    label: "Eiva",
    content:
      "Hi, I’m Eiva. You can take your time here. What has been feeling the heaviest lately?",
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
    label: "Eiva",
    content:
      "That sounds exhausting. You do not need perfect words for it to matter. I’m listening.",
  },
  {
    id: "m4",
    sender: "assistant",
    label: "Eiva",
    content:
      "We can slow this down together, notice patterns, and explore small next steps that feel manageable.",
  },
  {
    id: "m5",
    sender: "assistant",
    label: "Eiva",
    content:
      "If it keeps feeling intense, I can also help guide you toward a SheHealy doctor for deeper support.",
  },
];

export const EivaStoryMoments: StoryMoment[] = [
  {
    eyebrow: "A quieter beginning",
    title: "Opening up should feel safe before it feels clinical.",
    body: "Eiva creates a softer first step. No pressure to explain everything perfectly, just a calm place to begin.",
  },
  {
    eyebrow: "Validation first",
    title: "The conversation meets you where you are.",
    body: "Instead of rushing into advice, the experience reflects what you are feeling and helps you put language around it.",
  },
  {
    eyebrow: "A guided next step",
    title: "From private reflection to real support, gently.",
    body: "As the chat unfolds, the path becomes clearer: keep exploring with Eiva or move toward a SheHealy doctor when you are ready.",
  },
];
