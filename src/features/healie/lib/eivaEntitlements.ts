import { randomUUID } from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

import { supabaseServer } from "@/lib/supabase-server";
import { withTimeout } from "@/lib/withTimeout";

export const EIVA_FREE_QUESTION_LIMIT = 15;
export const EIVA_GUEST_COOKIE_NAME = "eiva_guest_id";
export const EIVA_STANDARD_PLAN = {
  code: "standard",
  name: "Standard",
  amountSubunits: 9900,
  currency: "INR",
  interval: "month",
} as const;

export type EivaEntitlement = {
  canSendMessage: boolean;
  requestAllowed?: boolean;
  freeQuestionsUsed: number;
  freeQuestionsRemaining: number;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  offer: typeof EIVA_STANDARD_PLAN;
};

type EntitlementRpcRow = {
  can_send_message?: boolean;
  allowed?: boolean;
  free_questions_used: number;
  free_questions_remaining: number;
  subscription_status: string | null;
  current_period_end: string | null;
};

function mapEntitlement(row: EntitlementRpcRow): EivaEntitlement {
  const hasSubscription = row.subscription_status !== null;

  return {
    canSendMessage:
      row.can_send_message ??
      (hasSubscription || row.free_questions_remaining > 0),
    requestAllowed: row.allowed,
    freeQuestionsUsed: row.free_questions_used,
    freeQuestionsRemaining: row.free_questions_remaining,
    subscriptionStatus: row.subscription_status,
    currentPeriodEnd: row.current_period_end,
    offer: EIVA_STANDARD_PLAN,
  };
}

function isUuid(value: string | null | undefined): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      ),
  );
}

export function getOrCreateGuestToken(request: NextRequest): {
  token: string;
  isNew: boolean;
} {
  const existing = request.cookies.get(EIVA_GUEST_COOKIE_NAME)?.value;

  if (isUuid(existing)) {
    return { token: existing, isNew: false };
  }

  return { token: randomUUID(), isNew: true };
}

export function attachGuestTokenCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set(EIVA_GUEST_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

async function callEntitlementRpc(params: {
  functionName: "get_eiva_entitlement" | "consume_eiva_question";
  userId?: string | null;
  guestToken?: string | null;
}): Promise<EivaEntitlement> {
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer.rpc(params.functionName, {
        p_user_id: params.userId ?? null,
        p_guest_token: params.guestToken ?? null,
      }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to check EIVA access.");
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | EntitlementRpcRow
    | null;

  if (!row) {
    throw new Error("EIVA access could not be determined.");
  }

  return mapEntitlement(row);
}

export function getEivaEntitlement(params: {
  userId?: string | null;
  guestToken?: string | null;
}): Promise<EivaEntitlement> {
  return callEntitlementRpc({
    functionName: "get_eiva_entitlement",
    ...params,
  });
}

export function consumeEivaQuestion(params: {
  userId?: string | null;
  guestToken?: string | null;
}): Promise<EivaEntitlement> {
  return callEntitlementRpc({
    functionName: "consume_eiva_question",
    ...params,
  });
}

export async function mergeGuestEivaUsage(params: {
  userId: string;
  guestToken: string | null | undefined;
}): Promise<void> {
  if (!isUuid(params.guestToken)) {
    return;
  }

  const { error } = await withTimeout(
    (async () =>
      supabaseServer.rpc("merge_eiva_guest_usage", {
        p_user_id: params.userId,
        p_guest_token: params.guestToken,
      }))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to merge guest EIVA usage.");
  }
}

export function isEivaSubscriptionRequired(
  entitlement: EivaEntitlement,
): boolean {
  return entitlement.requestAllowed !== undefined
    ? !entitlement.requestAllowed
    : !entitlement.canSendMessage;
}
