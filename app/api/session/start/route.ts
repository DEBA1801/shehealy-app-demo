import { NextRequest, NextResponse } from "next/server";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";
import {
  getFirstFlowQuestion,
  getPublishedMentalFlowVersionId,
} from "@/src/features/patient/lib/assessmentFlow";
import {
  mentalFlow,
  type MentalFlowQuestion,
} from "@/src/features/patient/lib/mentalFlow";
import {
  getPatientProfileByUserId,
  PatientAuthError,
  requirePatientFeatureAccess,
  requireAuthenticatedUserFromRequest,
} from "@/src/features/patient/lib/patientAuth";
import { withRouteMonitoring } from "@/src/shared/lib/technicalMonitoring";

type StartSessionResponse =
  | { session_id: string; question: MentalFlowQuestion }
  | { error: string };

async function createSession(
  request: NextRequest,
): Promise<NextResponse<StartSessionResponse>> {
  try {
    const user = await requireAuthenticatedUserFromRequest(request);
    await requirePatientFeatureAccess({
      userId: user.id,
      feature: "chat",
    });
    const patientProfile = await getPatientProfileByUserId(user.id);
    const flowVersionId = await getPublishedMentalFlowVersionId();
    const firstQuestion = await getFirstFlowQuestion(flowVersionId);

    if (!patientProfile) {
      return NextResponse.json(
        {
          error: "Complete patient onboarding before starting a Eiva session.",
        },
        { status: 403 },
      );
    }

    if (!firstQuestion?.id) {
      return NextResponse.json(
        { error: "No first question was found for the published flow." },
        { status: 500 },
      );
    }

    const initialQuestion =
      mentalFlow.questions[firstQuestion.question_key] ?? null;

    if (!initialQuestion) {
      return NextResponse.json(
        {
          error: "The first question is missing from the app flow definition.",
        },
        { status: 500 },
      );
    }

    const { data, error } = await withTimeout(
      (async () =>
        supabaseServer
          .from("assessment_sessions")
          .insert({
            patient_user_id: user.id,
            flow_version_id: flowVersionId,
            status: "in_progress",
            current_question_id: firstQuestion.id,
            started_at: new Date().toISOString(),
            last_activity_at: new Date().toISOString(),
          })
          .select("id")
          .single())(),
      8000,
    );

    if (error) {
      console.error("Failed to create session:", error);

      return NextResponse.json(
        { error: error.message || "Failed to start session." },
        { status: 500 },
      );
    }

    if (!data?.id) {
      console.error("Session insert succeeded but no session id was returned.");

      return NextResponse.json(
        { error: "Failed to start session." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { session_id: data.id, question: initialQuestion },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unexpected error while starting session:", error);

    if (error instanceof Error) {
      if (error instanceof PatientAuthError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.statusCode },
        );
      }

      if (error.message === "Supabase request timed out.") {
        return NextResponse.json(
          { error: "Timed out while connecting to Supabase." },
          { status: 504 },
        );
      }

      if (error.message.includes("No patient profile found.")) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      if (
        error.message.includes("Flow definition") ||
        error.message.includes("published flow version") ||
        error.message.includes("first flow question")
      ) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json(
        { error: error.message || "Internal server error." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 },
    );
  }
}

export async function GET(): Promise<NextResponse<StartSessionResponse>> {
  return NextResponse.json(
    { error: "Use POST to create a session." },
    { status: 405 },
  );
}

export const POST = withRouteMonitoring(
  {
    routeKey: "auth_session_start",
    slowThresholdMs: 2500,
  },
  async (request: NextRequest): Promise<NextResponse<StartSessionResponse>> =>
    createSession(request),
);
