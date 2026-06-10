import { withTimeout } from '../../../lib/withTimeout.ts';
import {
  mentalFlow,
  parseMentalFlowMultiSelectAnswer,
} from '../../features/healie/lib/mentalFlow.ts';

export type AssessmentAnswerRecord = {
  response_value: {
    question_key?: string;
    input_type?: string;
    value?: string;
    label?: string | null;
  };
  answered_at: string;
};

type AssessmentAnswerMap = Record<string, AssessmentAnswerRecord['response_value']>;
export type AssessmentSummaryAudience = 'patient' | 'healer' | 'doctor';
export type AssessmentSignalSnapshot = {
  emotional_state: string | null;
  duration: string | null;
  overwhelm_detail: string | null;
  sleep_state: string | null;
  energy_level: number | null;
  focus_level: number | null;
  support_state: string | null;
  support_need: string | null;
  coping_style: string | null;
  safety_level: number | null;
  additional_context: string | null;
  preferred_next_step: string | null;
};

const ASSESSMENT_ANSWERS_CACHE_TTL_MS = 15_000;

let assessmentAnswersCache = new Map<
  string,
  {
    expiresAt: number;
    data: AssessmentAnswerRecord[];
  }
>();

let assessmentAnswersPromiseCache = new Map<string, Promise<AssessmentAnswerRecord[]>>();

async function getSupabaseServer() {
  const { supabaseServer } = await import('../../../lib/supabase-server.ts');
  return supabaseServer;
}

export async function fetchAssessmentAnswers(
  assessmentSessionId: string
): Promise<AssessmentAnswerRecord[]> {
  const supabaseServer = await getSupabaseServer();
  const now = Date.now();
  const cached = assessmentAnswersCache.get(assessmentSessionId);

  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const inFlight = assessmentAnswersPromiseCache.get(assessmentSessionId);

  if (inFlight) {
    return inFlight;
  }

  const promise = withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('response_value, answered_at')
        .eq('assessment_session_id', assessmentSessionId)
        .order('answered_at', { ascending: true }))(),
    8000
  )
    .then(({ data, error }) => {
      if (error) {
        throw new Error(error.message || 'Failed to fetch assessment answers.');
      }

      const records = (data ?? []) as AssessmentAnswerRecord[];
      assessmentAnswersCache.set(assessmentSessionId, {
        expiresAt: Date.now() + ASSESSMENT_ANSWERS_CACHE_TTL_MS,
        data: records,
      });

      return records;
    })
    .finally(() => {
      assessmentAnswersPromiseCache.delete(assessmentSessionId);
    });

  assessmentAnswersPromiseCache.set(assessmentSessionId, promise);
  return promise;
}

export async function fetchAssessmentAnswersBatch(
  assessmentSessionIds: string[]
): Promise<Map<string, AssessmentAnswerRecord[]>> {
  const supabaseServer = await getSupabaseServer();
  const uniqueAssessmentSessionIds = [...new Set(assessmentSessionIds.filter(Boolean))];

  if (uniqueAssessmentSessionIds.length === 0) {
    return new Map();
  }

  const now = Date.now();
  const result = new Map<string, AssessmentAnswerRecord[]>();
  const missingAssessmentSessionIds: string[] = [];

  for (const assessmentSessionId of uniqueAssessmentSessionIds) {
    const cached = assessmentAnswersCache.get(assessmentSessionId);

    if (cached && cached.expiresAt > now) {
      result.set(assessmentSessionId, cached.data);
      continue;
    }

    missingAssessmentSessionIds.push(assessmentSessionId);
  }

  if (missingAssessmentSessionIds.length === 0) {
    return result;
  }

  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from('assessment_answers')
        .select('assessment_session_id, response_value, answered_at')
        .in('assessment_session_id', missingAssessmentSessionIds)
        .order('answered_at', { ascending: true }))(),
    8000
  );

  if (error) {
    throw new Error(error.message || 'Failed to fetch assessment answers.');
  }

  const groupedRecords = new Map<string, AssessmentAnswerRecord[]>();

  for (const assessmentSessionId of missingAssessmentSessionIds) {
    groupedRecords.set(assessmentSessionId, []);
  }

  for (const entry of (data ?? []) as Array<
    AssessmentAnswerRecord & { assessment_session_id: string }
  >) {
    const sessionRecords = groupedRecords.get(entry.assessment_session_id);

    if (!sessionRecords) {
      continue;
    }

    sessionRecords.push({
      response_value: entry.response_value,
      answered_at: entry.answered_at,
    });
  }

  for (const [assessmentSessionId, records] of groupedRecords.entries()) {
    assessmentAnswersCache.set(assessmentSessionId, {
      expiresAt: Date.now() + ASSESSMENT_ANSWERS_CACHE_TTL_MS,
      data: records,
    });
    result.set(assessmentSessionId, records);
  }

  return result;
}

function buildAnswerMap(answers: AssessmentAnswerRecord[]): AssessmentAnswerMap {
  return answers.reduce<AssessmentAnswerMap>((accumulator, entry) => {
    const responseValue = entry.response_value ?? {};
    const questionKey = responseValue.question_key;

    if (questionKey) {
      accumulator[questionKey] = responseValue;
    }

    return accumulator;
  }, {});
}

function getQuestionOptionLabel(
  questionKey: string,
  value: string
): string | null {
  return (
    mentalFlow.questions[questionKey]?.options?.find(
      (option) => option.value === value
    )?.label ?? null
  );
}

function getSelectedValues(
  answers: AssessmentAnswerMap,
  questionKey: string
): string[] {
  const rawValue = answers[questionKey]?.value;

  if (!rawValue) {
    return [];
  }

  return parseMentalFlowMultiSelectAnswer(rawValue) ?? [];
}

function getPrimaryFeeling(answers: AssessmentAnswerMap): string | null {
  const selectedValues = getSelectedValues(answers, 'q1');

  if (selectedValues.length > 0) {
    return getQuestionOptionLabel('q1', selectedValues[0]) ?? selectedValues[0];
  }

  return getAnswerLabel(answers, 'q1');
}

function deriveOverwhelmDetail(answers: AssessmentAnswerMap): string | null {
  const legacyDetail = getAnswerLabel(answers, 'q2a');

  if (legacyDetail) {
    return legacyDetail;
  }

  return getSelectedValues(answers, 'q1').includes('overwhelmed')
    ? 'feeling overwhelmed right now'
    : null;
}

function deriveSleepState(answers: AssessmentAnswerMap): string | null {
  const sleep = getAnswerLabel(answers, 'q3');

  if (!sleep) {
    return null;
  }

  return Number.isFinite(Number(sleep)) ? null : sleep;
}

function getImpactValue(answers: AssessmentAnswerMap): number | null {
  return getScaleValue(answers, 'q3');
}

function deriveEnergyLevel(answers: AssessmentAnswerMap): number | null {
  return getScaleValue(answers, 'q4') ?? getImpactValue(answers);
}

function deriveFocusLevel(answers: AssessmentAnswerMap): number | null {
  return getScaleValue(answers, 'q5') ?? getImpactValue(answers);
}

function deriveSupportState(answers: AssessmentAnswerMap): string | null {
  const legacyValue = getAnswerLabel(answers, 'q6');

  if (legacyValue) {
    return legacyValue;
  }

  switch (answers.q4?.value) {
    case 'supported_safe':
      return 'I feel supported and emotionally safe';
    case 'somewhat_supported_uneasy':
      return 'I feel somewhat supported, but still uneasy';
    case 'not_supported':
      return 'I do not really feel supported';
    case 'unsafe_right_now':
      return 'I do not feel emotionally safe right now';
    default:
      return null;
  }
}

function deriveSafetyLevel(answers: AssessmentAnswerMap): number | null {
  const legacyValue = getScaleValue(answers, 'q8');

  if (legacyValue !== null) {
    return legacyValue;
  }

  switch (answers.q4?.value) {
    case 'supported_safe':
      return 5;
    case 'somewhat_supported_uneasy':
      return 3;
    case 'not_supported':
      return 2;
    case 'unsafe_right_now':
      return 1;
    default:
      return null;
  }
}

export function extractAssessmentSignals(
  answers: AssessmentAnswerRecord[]
): AssessmentSignalSnapshot {
  const answerMap = buildAnswerMap(answers);

  return {
    emotional_state: getPrimaryFeeling(answerMap),
    duration: getAnswerLabel(answerMap, 'q2'),
    overwhelm_detail: deriveOverwhelmDetail(answerMap),
    sleep_state: deriveSleepState(answerMap),
    energy_level: deriveEnergyLevel(answerMap),
    focus_level: deriveFocusLevel(answerMap),
    support_state: deriveSupportState(answerMap),
    support_need: getAnswerLabel(answerMap, 'q6a'),
    coping_style: getAnswerLabel(answerMap, 'q7'),
    safety_level: deriveSafetyLevel(answerMap),
    additional_context: getAnswerLabel(answerMap, 'q9'),
    preferred_next_step: getAnswerLabel(answerMap, 'q10'),
  };
}

function getAnswerLabel(
  answers: AssessmentAnswerMap,
  questionKey: string
): string | null {
  const responseValue = answers[questionKey];
  const label = responseValue?.label ?? responseValue?.value;

  if (typeof label !== 'string') {
    return null;
  }

  const trimmed = label.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getScaleValue(
  answers: AssessmentAnswerMap,
  questionKey: string
): number | null {
  const rawValue = answers[questionKey]?.value;

  if (!rawValue) {
    return null;
  }

  const numericValue = Number(rawValue);
  return Number.isNaN(numericValue) ? null : numericValue;
}

function isSubstantiveFreeText(value: string | null): boolean {
  if (!value) {
    return false;
  }

  const normalized = value.trim().toLowerCase();

  return ![
    'no',
    'no thanks',
    'nothing',
    'nothing else',
    'none',
    'n/a',
    'na',
    'prefer not to say',
  ].includes(normalized);
}

function describeEmotionalState(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const feeling = getPrimaryFeeling(answers);
  const duration = getAnswerLabel(answers, 'q2');
  const overwhelmDetail = deriveOverwhelmDetail(answers);

  if (!feeling && !duration) {
    return null;
  }

  let sentence =
    audience === 'doctor'
      ? "From the patient's check-in, they report "
      : 'From your check-in, it sounds like ';

  if (feeling && duration) {
    sentence +=
      audience === 'doctor'
        ? `feeling ${feeling.toLowerCase()} for ${duration.toLowerCase()}.`
        : `you have been feeling ${feeling.toLowerCase()} for ${duration.toLowerCase()}.`;
  } else if (feeling) {
    sentence +=
      audience === 'doctor'
        ? `feeling ${feeling.toLowerCase()} lately.`
        : `you have been feeling ${feeling.toLowerCase()} lately.`;
  } else {
    sentence +=
      audience === 'doctor'
        ? `these feelings have been present ${duration?.toLowerCase()}.`
        : `these feelings have been around ${duration?.toLowerCase()}.`;
  }

  if (overwhelmDetail) {
    sentence +=
      audience === 'doctor'
        ? ` During heavier moments, the patient describes that ${overwhelmDetail.charAt(0).toLowerCase()}${overwhelmDetail.slice(1)}.`
        : ` When it becomes especially heavy, ${overwhelmDetail.charAt(0).toLowerCase()}${overwhelmDetail.slice(1)}.`;
  }

  return sentence;
}

function describeSleep(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const sleep = getAnswerLabel(answers, 'q3');

  if (answers.q3?.value && Number.isFinite(Number(answers.q3.value))) {
    return null;
  }

  switch (sleep) {
    case 'Mostly restful':
      return audience === 'doctor'
        ? 'The patient reports that sleep has been mostly restful.'
        : 'Sleep has been mostly restful.';
    case 'A little disturbed':
      return audience === 'doctor'
        ? 'The patient reports that sleep has been a little unsettled lately.'
        : 'Sleep has been a little unsettled lately.';
    case 'I have had trouble falling asleep':
      return audience === 'doctor'
        ? 'The patient reports difficulty sleeping, especially with falling asleep.'
        : 'Sleep has been difficult, especially when it comes to falling asleep.';
    case 'I wake up often or too early':
      return audience === 'doctor'
        ? 'The patient reports sleep disruption from frequent waking or waking too early.'
        : 'Sleep has been disrupted by frequent waking or waking too early.';
    case 'I feel tired even after sleeping':
      return audience === 'doctor'
        ? 'The patient reports still waking up tired even after sleeping.'
        : 'Even after sleeping, you still wake up tired.';
    default:
      return null;
  }
}

function describeEnergyAndFocus(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const dailyImpact = getImpactValue(answers);
  const lowEnergy = deriveEnergyLevel(answers);
  const focus = deriveFocusLevel(answers);
  const details: string[] = [];

  if (dailyImpact !== null && getScaleValue(answers, 'q5') === null) {
    switch (dailyImpact) {
      case 1:
        details.push('the day-to-day impact has stayed fairly light');
        break;
      case 2:
        details.push('day-to-day life has felt a little heavier than usual');
        break;
      case 3:
        details.push('this has been affecting daily life in a noticeable but mixed way');
        break;
      case 4:
        details.push('this has been affecting daily life quite a bit');
        break;
      case 5:
        details.push('this has been hitting daily life very strongly');
        break;
      default:
        break;
    }
  }

  switch (lowEnergy) {
    case 1:
      details.push('energy has only dipped occasionally');
      break;
    case 2:
      details.push('energy has been low from time to time');
      break;
    case 3:
      details.push('energy has felt uneven through the day');
      break;
    case 4:
      details.push('energy has been low much of the day');
      break;
    case 5:
      details.push('energy has been low almost all day');
      break;
    default:
      break;
  }

  switch (focus) {
    case 1:
      details.push('staying present and focused has still felt fairly easy');
      break;
    case 2:
      details.push('focus has felt mostly manageable');
      break;
    case 3:
      details.push('focus has felt on and off');
      break;
    case 4:
      details.push('focus has been hard to hold onto');
      break;
    case 5:
      details.push('focus has felt very difficult to hold onto');
      break;
    default:
      break;
  }

  if (details.length === 0) {
    return null;
  }

  if (details.length === 1) {
    return audience === 'doctor'
      ? `The patient reports that ${details[0]}.`
      : `Lately, ${details[0]}.`;
  }

  return audience === 'doctor'
    ? `The patient reports that ${details[0]}, and that ${details[1]}.`
    : `Lately, ${details[0]}, and ${details[1]}.`;
}

function describeSupportAndSafety(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const support = deriveSupportState(answers);
  const supportNeed = getAnswerLabel(answers, 'q6a');
  const coping = getAnswerLabel(answers, 'q7');
  const safety = deriveSafetyLevel(answers);
  const details: string[] = [];

  switch (support) {
    case 'Yes, I feel supported':
    case 'I feel supported and emotionally safe':
      details.push(
        audience === 'doctor'
          ? 'they do feel supported by someone they can turn to'
          : 'you do feel supported by someone you can turn to'
      );
      break;
    case 'Sometimes, but not consistently':
    case 'I feel somewhat supported, but still uneasy':
      details.push('support feels inconsistent right now');
      break;
    case 'Not really':
    case 'I do not really feel supported':
      details.push(
        audience === 'doctor'
          ? 'they do not really feel they have someone to talk to'
          : 'you do not really feel you have someone to talk to'
      );
      break;
    case 'I am not sure':
      details.push(
        audience === 'doctor'
          ? 'they are unsure whether they have the support they need'
          : 'you are unsure whether you have the support you need'
      );
      break;
    case 'I do not feel emotionally safe right now':
      details.push(
        audience === 'doctor'
          ? 'they do not feel emotionally safe or well supported right now'
          : 'you do not feel emotionally safe or well supported right now'
      );
      break;
    default:
      break;
  }

  switch (coping) {
    case 'Resting or taking quiet time':
      details.push(
        audience === 'doctor'
          ? 'they have mostly been coping by trying to rest and take quiet time'
          : 'you have mostly been coping by trying to rest and take quiet time'
      );
      break;
    case 'Talking to someone I trust':
      details.push(
        audience === 'doctor'
          ? 'they have mostly been coping by talking to someone they trust'
          : 'you have mostly been coping by talking to someone you trust'
      );
      break;
    case 'Keeping busy and pushing through':
      details.push(
        audience === 'doctor'
          ? 'they have mostly been coping by staying busy and pushing through'
          : 'you have mostly been coping by staying busy and pushing through'
      );
      break;
    case 'I have not really known what to do':
      details.push(
        audience === 'doctor'
          ? 'they have not really known what to do with what they are feeling'
          : 'you have not really known what to do with what you are feeling'
      );
      break;
    default:
      break;
  }

  switch (safety) {
    case 1:
      details.push(
        audience === 'doctor'
          ? 'right now, they do not feel emotionally safe in their day-to-day environment'
          : 'right now, you do not feel emotionally safe in your day-to-day environment'
      );
      break;
    case 2:
      details.push(
        audience === 'doctor'
          ? 'right now, they feel only a little emotionally safe in their day-to-day environment'
          : 'right now, you feel only a little emotionally safe in your day-to-day environment'
      );
      break;
    case 3:
      details.push(
        audience === 'doctor'
          ? 'their sense of emotional safety in daily life feels mixed'
          : 'your sense of emotional safety in daily life feels mixed'
      );
      break;
    case 4:
      details.push(
        audience === 'doctor'
          ? 'they mostly feel emotionally safe in daily life'
          : 'you mostly feel emotionally safe in daily life'
      );
      break;
    case 5:
      details.push(
        audience === 'doctor'
          ? 'they feel emotionally safe in daily life'
          : 'you feel emotionally safe in daily life'
      );
      break;
    default:
      break;
  }

  if (
    supportNeed &&
    supportNeed !== 'I am not sure yet' &&
    supportNeed !== "I'm not sure yet"
  ) {
    details.push(
      `the kind of support that may help most right now is ${supportNeed.charAt(0).toLowerCase()}${supportNeed.slice(1)}`
    );
  }

  if (details.length === 0) {
    return null;
  }

  if (audience === 'doctor') {
    return `The patient reports that ${details.join(', ')}.`;
  }

  return `${details[0].charAt(0).toUpperCase()}${details[0].slice(1)}, ${details
    .slice(1)
    .join(', ')}.`;
}

function describeAdditionalContext(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const freeText = getAnswerLabel(answers, 'q9');

  if (!isSubstantiveFreeText(freeText)) {
    return null;
  }

  return audience === 'doctor'
    ? `The patient also shared: "${freeText}".`
    : `You also shared: "${freeText}".`;
}

function describePreferredNextStep(
  answers: AssessmentAnswerMap,
  audience: AssessmentSummaryAudience
): string | null {
  const nextStep = getAnswerLabel(answers, 'q10');

  switch (nextStep) {
    case 'A gentle summary of what I shared':
      return audience === 'doctor'
        ? 'The patient indicated that a calm summary of what they are experiencing would feel helpful next.'
        : 'A calm summary of what you are experiencing would feel helpful next.';
    case 'Ideas for grounding or self-care':
      return audience === 'doctor'
        ? 'The patient indicated that gentle grounding ideas or self-care support would feel helpful next.'
        : 'Gentle grounding ideas or self-care support would feel helpful next.';
    case 'Guidance on whether I should seek extra support':
      return audience === 'doctor'
        ? 'The patient indicated that they are looking for guidance on whether it may be time to seek extra support.'
        : 'You are looking for gentle guidance on whether it may be time to seek extra support.';
    case "I'm not sure yet":
    case 'I am not sure yet':
      return audience === 'doctor'
        ? 'The patient indicated that they are not yet sure what would feel most helpful next.'
        : 'You are not fully sure what would feel most helpful next yet.';
    default:
      return null;
  }
}

export function buildAssessmentSummary(
  answers: AssessmentAnswerRecord[],
  options?: { audience?: AssessmentSummaryAudience }
): string {
  const audience = options?.audience ?? 'patient';
  const answerMap = buildAnswerMap(answers);
  const parts = [
    describeEmotionalState(answerMap, audience),
    describeSleep(answerMap, audience),
    describeEnergyAndFocus(answerMap, audience),
    describeSupportAndSafety(answerMap, audience),
    describeAdditionalContext(answerMap, audience),
    describePreferredNextStep(answerMap, audience),
  ].filter((value): value is string => Boolean(value));

  if (parts.length === 0) {
    return 'No assessment answers were recorded.';
  }

  return parts.join(' ');
}
