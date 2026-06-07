import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  type AssessmentSessionRecord,
  getAssessmentSession,
  getFlowOptions,
  getFlowQuestionByKey,
} from "@/src/features/healie/lib/assessmentFlow";
import {
  mentalFlow,
  parseMentalFlowMultiSelectAnswer,
} from "@/src/features/healie/lib/mentalFlow";

type SaveAnswerInput = {
  sessionId: string;
  questionId: string;
  answerValue: string;
  session?: AssessmentSessionRecord;
};

function normalizeSaveAnswerError(message: string): string {
  if (
    message.includes("Could not find the table 'public.assessment_answers'")
  ) {
    return "The assessment_answers table is missing from Supabase.";
  }

  return message;
}

export async function saveAnswer({
  sessionId,
  questionId,
  answerValue,
  session: providedSession,
}: SaveAnswerInput): Promise<string | null> {
  const session = providedSession ?? (await getAssessmentSession(sessionId));

  if (!session) {
    return "assessment_session_id was not found.";
  }

  const flowQuestion = await getFlowQuestionByKey(
    session.flow_version_id,
    questionId,
  );

  if (!flowQuestion) {
    return `Question "${questionId}" was not found in the published flow.`;
  }

  const flowOptions =
    flowQuestion.input_type === "single_select"
      ? await getFlowOptions(flowQuestion.id)
      : [];

  const appQuestion = mentalFlow.questions[questionId] ?? null;
  const selectedOption =
    flowQuestion.input_type === "single_select"
      ? flowOptions.find((option) => option.option_key === answerValue)
      : null;

  let responseLabel: string | null = selectedOption?.label ?? null;
  let responseInputType = flowQuestion.input_type;

  if (appQuestion?.type === "mcq") {
    const appOption =
      appQuestion.options?.find((option) => option.value === answerValue) ?? null;

    responseLabel = appOption?.label ?? responseLabel;
  } else if (appQuestion?.type === "multi_select") {
    const selectedValues = parseMentalFlowMultiSelectAnswer(answerValue);

    if (!selectedValues) {
      return `Question "${questionId}" received an invalid multi-select answer.`;
    }

    const selectedLabels = selectedValues
      .map(
        (value) =>
          appQuestion.options?.find((option) => option.value === value)?.label ?? null,
      )
      .filter((label): label is string => Boolean(label));

    responseLabel = selectedLabels.length > 0 ? selectedLabels.join(" • ") : null;
    responseInputType = "multi_select";
  } else if (appQuestion?.type === "scale") {
    responseLabel = answerValue;
  } else if (appQuestion?.type === "text") {
    responseLabel = answerValue.trim() || null;
  }

  const responseValue = {
    question_key: questionId,
    input_type: responseInputType,
    value: answerValue,
    label: responseLabel,
  };

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("assessment_answers").upsert(
        {
          assessment_session_id: sessionId,
          question_id: flowQuestion.id,
          selected_option_id: selectedOption?.id ?? null,
          response_value: responseValue,
          answered_at: new Date().toISOString(),
        },
        {
          onConflict: "assessment_session_id,question_id",
        },
      ))(),
    8000,
  );

  return error ? normalizeSaveAnswerError(error.message) : null;
}
