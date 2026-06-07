export type MentalFlowQuestionType = "mcq" | "multi_select" | "scale" | "text";

export type MentalFlowOption = {
  label: string;
  value: string;
  next?: string;
};

export type MentalFlowQuestion = {
  id: string;
  text: string;
  type: MentalFlowQuestionType;
  description?: string;
  options?: MentalFlowOption[];
  maxSelections?: number;
  scale?: {
    min: number;
    max: number;
    minLabel: string;
    maxLabel: string;
  };
  placeholder?: string;
  next?: string;
};

export type MentalFlow = {
  start: string;
  questions: Record<string, MentalFlowQuestion>;
};

export const EIVA_PROGRESS_BRANCHING_STEP = 4;
export const EIVA_PROGRESS_MAX_STEPS = 6;
export const EIVA_PROGRESS_LOWER_TOTAL = 5;
export const EIVA_PROGRESS_HIGHER_TOTAL = 6;

const HIGHER_NEED_Q1_VALUES = new Set([
  "overwhelmed",
  "unsupported",
  "unsafe",
]);

const HIGHER_NEED_Q4_VALUES = new Set(["not_supported", "unsafe_right_now"]);

export function getEivaSessionStepForQuestion(questionId: string): number | null {
  switch (questionId) {
    case "q1":
      return 1;
    case "q2":
      return 2;
    case "q3":
      return 3;
    case "q4":
      return 4;
    case "q6a":
    case "q10":
      return 5;
    case "q9":
      return 6;
    default:
      return null;
  }
}

export function parseMentalFlowMultiSelectAnswer(answer: string): string[] | null {
  try {
    const parsed = JSON.parse(answer) as unknown;

    if (!Array.isArray(parsed)) {
      return null;
    }

    const values = parsed
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    return values.length > 0 ? values : null;
  } catch {
    return null;
  }
}

export function shouldUseHigherNeedBranch(params: {
  selectedFeelings: string[];
  impactLevel: number | null;
  supportStateValue: string | null;
}): boolean {
  if (params.selectedFeelings.some((value) => HIGHER_NEED_Q1_VALUES.has(value))) {
    return true;
  }

  if ((params.impactLevel ?? 0) >= 4) {
    return true;
  }

  if (
    params.supportStateValue &&
    HIGHER_NEED_Q4_VALUES.has(params.supportStateValue)
  ) {
    return true;
  }

  return false;
}

export const mentalFlow: MentalFlow = {
  start: "q1",
  questions: {
    q1: {
      id: "q1",
      text: "What feels most true right now?",
      description:
        "Choose up to 2 cards. Start with the one that feels most immediate right now.",
      type: "multi_select",
      maxSelections: 2,
      options: [
        { label: "Overwhelmed", value: "overwhelmed" },
        { label: "Anxious", value: "anxious" },
        { label: "Sad or low", value: "sad_low" },
        { label: "Exhausted", value: "exhausted" },
        { label: "Disconnected or numb", value: "disconnected" },
        { label: "I feel unsupported", value: "unsupported" },
        { label: "I feel emotionally unsafe", value: "unsafe" },
        { label: "I'm not sure, I just know something feels off", value: "something_off" },
      ],
      next: "q2",
    },
    q2a: {
      id: "q2a",
      text: "When things feel overwhelming, what feels hardest right now?",
      description:
        "Pick what feels most true in this moment. This helps us respond with more care.",
      type: "mcq",
      options: [
        {
          label: "My thoughts feel heavy or crowded",
          value: "thoughts",
          next: "q2",
        },
        {
          label: "Daily tasks feel hard to manage",
          value: "tasks",
          next: "q2",
        },
        { label: "My emotions feel intense", value: "emotions", next: "q2" },
        {
          label: "I am not sure, I just know it feels like a lot",
          value: "unsure",
          next: "q2",
        },
      ],
    },
    q2: {
      id: "q2",
      text: "How long has this been going on?",
      description: "A rough sense is enough. You do not need to be exact.",
      type: "mcq",
      options: [
        { label: "Just the last few days", value: "days", next: "q3" },
        { label: "Around a couple of weeks", value: "weeks", next: "q3" },
        { label: "More than a month", value: "month_plus", next: "q3" },
        { label: "It comes and goes", value: "comes_and_goes", next: "q3" },
      ],
    },
    q3: {
      id: "q3",
      text: "How much is this affecting your day-to-day right now?",
      description:
        "Think about sleep, focus, energy, and how hard it feels to get through the day.",
      type: "scale",
      scale: {
        min: 1,
        max: 5,
        minLabel: "1 = A little",
        maxLabel: "5 = A lot",
      },
      next: "q4",
    },
    q4: {
      id: "q4",
      text: "Which feels closest right now?",
      description:
        "This helps EIVA understand both your sense of support and how safe things feel emotionally.",
      type: "mcq",
      options: [
        {
          label: "I feel supported and emotionally safe",
          value: "supported_safe",
        },
        {
          label: "I feel somewhat supported, but still uneasy",
          value: "somewhat_supported_uneasy",
        },
        {
          label: "I do not really feel supported",
          value: "not_supported",
        },
        {
          label: "I do not feel emotionally safe right now",
          value: "unsafe_right_now",
        },
      ],
    },
    q5: {
      id: "q5",
      text: "How easy has it been to stay present and focused?",
      description:
        "This can include work, study, home tasks, or even simple conversations.",
      type: "scale",
      scale: {
        min: 1,
        max: 5,
        minLabel: "Very easy",
        maxLabel: "Very hard",
      },
      next: "q6",
    },
    q6: {
      id: "q6",
      text: "Do you feel like you have someone to talk to?",
      description:
        "Support can be a friend, partner, family member, therapist, or anyone who helps you feel heard.",
      type: "mcq",
      options: [
        { label: "Yes, I feel supported", value: "supported", next: "q7" },
        {
          label: "Sometimes, but not consistently",
          value: "sometimes_supported",
          next: "q7",
        },
        { label: "Not really", value: "not_supported", next: "q6a" },
        { label: "I am not sure", value: "unsure", next: "q7" },
      ],
    },
    q6a: {
      id: "q6a",
      text: "What feels most needed right now?",
      description:
        "Choose the option that feels closest. This helps EIVA meet you with the right kind of care.",
      type: "mcq",
      options: [
        {
          label: "Someone to listen without judging",
          value: "listening_support",
          next: "q9",
        },
        {
          label: "Practical help getting through the day",
          value: "practical_support",
          next: "q9",
        },
        {
          label: "Guidance on what to do next",
          value: "guidance",
          next: "q9",
        },
        { label: "I'm not sure yet", value: "not_sure", next: "q9" },
      ],
      next: "q9",
    },
    q7: {
      id: "q7",
      text: "How have you been coping with these feelings so far?",
      description:
        "You can choose what feels closest to your current way of coping.",
      type: "mcq",
      options: [
        { label: "Resting or taking quiet time", value: "rest", next: "q8" },
        { label: "Talking to someone I trust", value: "talking", next: "q8" },
        {
          label: "Keeping busy and pushing through",
          value: "pushing_through",
          next: "q8",
        },
        {
          label: "I have not really known what to do",
          value: "unsure_how_to_cope",
          next: "q8",
        },
      ],
    },
    q8: {
      id: "q8",
      text: "How emotionally safe do you feel in your day-to-day environment right now?",
      description:
        "This can include home, work, relationships, or the spaces you move through most often.",
      type: "scale",
      scale: {
        min: 1,
        max: 5,
        minLabel: "Not safe at all",
        maxLabel: "Very safe",
      },
      next: "q9",
    },
    q9: {
      id: "q9",
      text: "Anything you want EIVA to understand before the chat begins?",
      description:
        "Only share what feels comfortable.",
      type: "text",
      placeholder:
        "You might share what feels heaviest, what support you wish you had, or anything else that feels important.",
    },
    q10: {
      id: "q10",
      text: "What would feel most helpful for you after this check-in?",
      description:
        "This helps guide the next step in a way that feels more supportive and personal.",
      type: "mcq",
      options: [
        { label: "A gentle summary of what I shared", value: "summary" },
        { label: "Ideas for grounding or self-care", value: "self_care" },
        {
          label: "Guidance on whether I should seek extra support",
          value: "extra_support",
        },
        { label: "I'm not sure yet", value: "unsure" },
      ],
    },
  },
};
