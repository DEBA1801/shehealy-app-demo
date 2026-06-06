export type MentalFlowQuestionType = "mcq" | "scale" | "text";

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

export const mentalFlow: MentalFlow = {
  start: "q1",
  questions: {
    q1: {
      id: "q1",
      text: "How have you been feeling lately?",
      description:
        "There is no right answer here. Choose the option that feels closest to your experience today.",
      type: "mcq",
      options: [
        { label: "Calm", value: "calm", next: "q2" },
        { label: "Stressed", value: "stressed", next: "q2" },
        { label: "Anxious", value: "anxious", next: "q2" },
        { label: "Overwhelmed", value: "overwhelmed", next: "q2a" },
        { label: "Sad", value: "sad", next: "q2" },
      ],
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
      text: "How long have you been feeling this way?",
      description: "A rough sense is enough. You do not need to be exact.",
      type: "mcq",
      options: [
        { label: "Just the past few days", value: "days", next: "q3" },
        { label: "Around a couple of weeks", value: "weeks", next: "q3" },
        { label: "For more than a month", value: "month_plus", next: "q3" },
        { label: "It comes and goes", value: "comes_and_goes", next: "q3" },
      ],
    },
    q3: {
      id: "q3",
      text: "How has your sleep been recently?",
      description:
        "Sleep can sometimes reflect how supported or stretched we are feeling.",
      type: "mcq",
      options: [
        { label: "Mostly restful", value: "restful", next: "q4" },
        {
          label: "A little disturbed",
          value: "slightly_disturbed",
          next: "q4",
        },
        {
          label: "I have had trouble falling asleep",
          value: "trouble_falling_asleep",
          next: "q4",
        },
        {
          label: "I wake up often or too early",
          value: "frequent_waking",
          next: "q4",
        },
        {
          label: "I feel tired even after sleeping",
          value: "unrested",
          next: "q4",
        },
      ],
    },
    q4: {
      id: "q4",
      text: "Do you feel low on energy during the day?",
      description: "Use the scale to show how often this has felt true lately.",
      type: "scale",
      scale: {
        min: 1,
        max: 5,
        minLabel: "Rarely",
        maxLabel: "Almost always",
      },
      next: "q5",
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
      text: "Thank you for sharing that. What kind of support feels most needed right now?",
      description:
        "Choose the option that feels closest. This can help shape a more caring next step.",
      type: "mcq",
      options: [
        {
          label: "Someone to listen without judging",
          value: "listening_support",
          next: "q7",
        },
        {
          label: "Practical help with daily life",
          value: "practical_support",
          next: "q7",
        },
        {
          label: "Gentle guidance on what to do next",
          value: "guidance",
          next: "q7",
        },
        { label: "I am not sure yet", value: "not_sure", next: "q7" },
      ],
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
      text: "Would you like to share anything else?",
      description:
        "Only share what feels comfortable. A few words or a full thought are both okay.",
      type: "text",
      placeholder:
        "You might share what has been weighing on you, what support you wish you had, or anything else that feels important.",
      next: "q10",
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
        { label: "I am not sure yet", value: "unsure" },
      ],
    },
  },
};
