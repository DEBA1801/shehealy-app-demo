import {
  buildOnboardingHref,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";
import {
  getHealieFullNameFromUser,
  getHealieOnboardingStatus,
} from "@/src/features/healie/lib/healieAuth";
import { getHealieProfileByUserId } from "@/src/features/healie/lib/healieAuth";
import { getHealerProfileByUserId } from "@/src/features/healer/lib/healerAuth";
import type { User } from "@supabase/supabase-js";

import {
  lookupAnyOtpAccountByIdentifier,
  lookupOtpAccountsByIdentifier,
  type AuthOtpAccountLookup,
} from "@/src/shared/lib/authOtpServer";
import {
  normalizeOtpEmail,
  normalizeOtpPhoneNumber,
  type AuthOtpMode,
  type AuthOtpRole,
} from "@/src/shared/lib/authOtp";

export type AuthOtpResolvedAccount = AuthOtpAccountLookup & {
  normalizedIdentifier: string;
};

type AuthOtpRequestPreparation = {
  role: AuthOtpRole;
  mode: AuthOtpMode;
  normalizedIdentifier: string;
  account: AuthOtpResolvedAccount | null;
  targetEmail: string;
};

function isSafeNextPath(value: string | undefined): value is string {
  return Boolean(value && value.startsWith("/") && !value.startsWith("//"));
}

function matchesRoutePrefix(nextPath: string, prefix: string): boolean {
  return (
    nextPath === prefix ||
    nextPath.startsWith(`${prefix}/`) ||
    nextPath.startsWith(`${prefix}?`) ||
    nextPath.startsWith(`${prefix}#`)
  );
}

function resolveSignedInDestination(
  role: AuthUserType,
  nextPath: string | undefined,
  profileComplete: boolean,
): string {
  const normalizedRole = role === "healer" ? "healer" : "healie";

  if (!profileComplete) {
    return buildOnboardingHref(normalizedRole, nextPath);
  }

  const allowedPrefixes =
    normalizedRole === "healer"
      ? ["/healer"]
      : ["/healie", "/chat", "/eiva-session"];
  const defaultPath = normalizedRole === "healer" ? "/healer" : "/healie";

  if (
    isSafeNextPath(nextPath) &&
    allowedPrefixes.some((prefix) => matchesRoutePrefix(nextPath, prefix))
  ) {
    return nextPath;
  }

  return defaultPath;
}

export async function prepareOtpRequest(params: {
  role: AuthOtpRole;
  mode: AuthOtpMode;
  identifier: string;
  email?: string | null;
  phoneNumber?: string | null;
}): Promise<AuthOtpRequestPreparation> {
  const normalizedEmail = normalizeOtpEmail(params.identifier);

  if (!normalizedEmail) {
    throw new Error("Please enter a valid email address.");
  }

  if (params.mode === "signup") {
    return {
      role: params.role,
      mode: params.mode,
      normalizedIdentifier: normalizedEmail,
      account: null,
      targetEmail: normalizedEmail,
    };
  }

  const accounts = await lookupOtpAccountsByIdentifier({
    role: params.role,
    identifier: normalizedEmail,
  });

  if (accounts.length === 0) {
    throw new Error(
      params.role === "healer"
        ? "We couldn't find a healer account matching that email address."
        : "We couldn't find a Healie account matching that email address.",
    );
  }

  const account = accounts[0];

  return {
    role: params.role,
    mode: params.mode,
    normalizedIdentifier: normalizedEmail,
    account: {
      ...account,
      normalizedIdentifier: normalizedEmail,
    },
    targetEmail: account.email ?? normalizedEmail,
  };
}

export async function ensureOtpSignupIsAllowed(params: {
  role: AuthOtpRole;
  identifier: string;
  email?: string | null;
  phoneNumber?: string | null;
}): Promise<void> {
  const normalizedEmail = normalizeOtpEmail(params.identifier);

  if (!normalizedEmail) {
    throw new Error("Please enter a valid email address.");
  }

  const existingAccounts = await lookupAnyOtpAccountByIdentifier({
    identifier: normalizedEmail,
  });

  if (existingAccounts.length > 0) {
    const existing = existingAccounts[0];
    if (existing.role === params.role) {
      throw new Error(
        params.role === "healer"
          ? "A healer account with this email address already exists. Please try signing in instead."
          : "A Healie account with this email address already exists. Please try signing in instead.",
      );
    } else {
      throw new Error(
        existing.role === "healer"
          ? "This email is already registered as a healer. Please sign in as a healer instead."
          : "This email is already registered as a Healie. Please sign in as a Healie instead.",
      );
    }
  }
}

export async function resolveOtpVerificationTarget(params: {
  role: AuthOtpRole;
  mode: AuthOtpMode;
  identifier: string;
  email?: string | null;
  phoneNumber?: string | null;
}): Promise<string> {
  const preparation = await prepareOtpRequest(params);

  return preparation.targetEmail;
}

export async function resolveOtpAuthenticatedDestination(params: {
  user: Pick<User, "id" | "user_metadata">;
  role: AuthOtpRole;
  nextPath?: string;
}): Promise<string> {
  if (params.role === "healer") {
    const profile = await getHealerProfileByUserId(params.user.id);
    return resolveSignedInDestination(
      "healer",
      params.nextPath,
      Boolean(profile),
    );
  }

  const profile = await getHealieProfileByUserId(params.user.id);
  const fullName = getHealieFullNameFromUser(params.user);
  const onboardingStatus = getHealieOnboardingStatus({
    fullName,
    profile,
  });

  if (!onboardingStatus.complete) {
    return buildOnboardingHref("healie", params.nextPath);
  }

  return resolveSignedInDestination(
    "healie",
    params.nextPath,
    onboardingStatus.complete,
  );
}

export function normalizeOtpOptionalContacts(params: {
  email?: string | null;
  phoneNumber?: string | null;
}): {
  email: string | null;
  phoneNumber: string | null;
} {
  return {
    email: normalizeOtpEmail(params.email) ?? null,
    phoneNumber: normalizeOtpPhoneNumber(params.phoneNumber) ?? null,
  };
}
