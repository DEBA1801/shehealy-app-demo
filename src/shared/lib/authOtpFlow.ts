import {
  buildOnboardingHref,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";
import {
  getPatientConsultationProfileStatus,
  getPatientFullNameFromUser,
  getPatientOnboardingStatus,
} from "@/src/features/healie/lib/healieAuth";
import { getPatientProfileByUserId } from "@/src/features/healie/lib/healieAuth";
import { getDoctorProfileByUserId } from "@/src/features/doctor/lib/doctorAuth";
import type { User } from "@supabase/supabase-js";

import {
  lookupOtpAccountsByIdentifier,
  type AuthOtpAccountLookup,
} from "@/src/shared/lib/authOtpServer";
import {
  normalizeOtpEmail,
  normalizeOtpIdentifier,
  normalizeOtpPhoneNumber,
  type AuthOtpChannel,
  type AuthOtpIdentifierType,
  type AuthOtpMode,
  type AuthOtpRole,
} from "@/src/shared/lib/authOtp";

export type AuthOtpResolvedAccount = AuthOtpAccountLookup & {
  identifierType: AuthOtpIdentifierType;
  normalizedIdentifier: string;
};

type AuthOtpRequestPreparation = {
  role: AuthOtpRole;
  mode: AuthOtpMode;
  normalizedIdentifier: string;
  identifierType: AuthOtpIdentifierType;
  account: AuthOtpResolvedAccount | null;
  availableChannels: AuthOtpChannel[];
  targetValueByChannel: Record<AuthOtpChannel, string | null>;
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
  const normalizedRole = role === "doctor" ? "doctor" : "healie";

  if (!profileComplete) {
    return buildOnboardingHref(normalizedRole, nextPath);
  }

  const allowedPrefixes =
    normalizedRole === "doctor"
      ? ["/doctor"]
      : ["/healie", "/chat", "/eiva-session"];
  const defaultPath = normalizedRole === "doctor" ? "/doctor" : "/healie";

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
  const normalizedIdentifier = normalizeOtpIdentifier(params.identifier);

  if (!normalizedIdentifier) {
    throw new Error("Enter a valid email address or phone number.");
  }

  if (params.mode === "signup") {
    const optionalContacts = normalizeOtpOptionalContacts({
      email: params.email,
      phoneNumber: params.phoneNumber,
    });
    const emailTarget =
      normalizedIdentifier.type === "email"
        ? normalizedIdentifier.value
        : optionalContacts.email;
    const smsTarget =
      normalizedIdentifier.type === "phone"
        ? normalizedIdentifier.value
        : optionalContacts.phoneNumber;
    const availableChannels: AuthOtpChannel[] = [];

    if (smsTarget) {
      availableChannels.push("sms");
    }

    if (emailTarget) {
      availableChannels.push("email");
    }

    if (availableChannels.length === 0) {
      throw new Error(
        "Add a valid email address or mobile number to continue.",
      );
    }

    return {
      role: params.role,
      mode: params.mode,
      normalizedIdentifier: normalizedIdentifier.value,
      identifierType: normalizedIdentifier.type,
      account: null,
      availableChannels,
      targetValueByChannel: {
        email: emailTarget,
        sms: smsTarget,
      },
    };
  }

  const accounts = await lookupOtpAccountsByIdentifier({
    role: params.role,
    identifier: normalizedIdentifier.value,
  });

  if (accounts.length === 0) {
    throw new Error(
      params.role === "doctor"
        ? "We could not find a doctor account for that identifier."
        : "We could not find a Healie account for that identifier.",
    );
  }

  const account = accounts[0];
  const availableChannels = account.availableChannels;

  if (availableChannels.length === 0) {
    throw new Error(
      "This account does not have an email or phone number ready for OTP login yet.",
    );
  }

  return {
    role: params.role,
    mode: params.mode,
    normalizedIdentifier: normalizedIdentifier.value,
    identifierType: normalizedIdentifier.type,
    account: {
      ...account,
      identifierType: normalizedIdentifier.type,
      normalizedIdentifier: normalizedIdentifier.value,
    },
    availableChannels,
    targetValueByChannel: {
      email: account.email,
      sms: account.phoneNumber,
    },
  };
}

export async function ensureOtpSignupIsAllowed(params: {
  role: AuthOtpRole;
  identifier: string;
  email?: string | null;
  phoneNumber?: string | null;
}): Promise<void> {
  const normalizedIdentifier = normalizeOtpIdentifier(params.identifier);

  if (!normalizedIdentifier) {
    throw new Error("Enter a valid email address or phone number.");
  }

  const optionalContacts = normalizeOtpOptionalContacts({
    email: params.email,
    phoneNumber: params.phoneNumber,
  });
  const identifiersToCheck = [
    normalizedIdentifier.value,
    optionalContacts.email,
    optionalContacts.phoneNumber,
  ].filter(
    (value, index, values): value is string =>
      Boolean(value) && values.indexOf(value) === index,
  );

  for (const identifier of identifiersToCheck) {
    const existingAccounts = await lookupOtpAccountsByIdentifier({
      role: params.role,
      identifier,
    });

    if (existingAccounts.length > 0) {
      throw new Error(
        params.role === "doctor"
          ? "A doctor account already exists for that email or phone number. Try signing in instead."
          : "A Healie account already exists for that email or phone number. Try signing in instead.",
      );
    }
  }
}

export async function resolveOtpVerificationTarget(params: {
  role: AuthOtpRole;
  mode: AuthOtpMode;
  identifier: string;
  channel: AuthOtpChannel;
  email?: string | null;
  phoneNumber?: string | null;
}): Promise<string> {
  const preparation = await prepareOtpRequest(params);
  const targetValue = preparation.targetValueByChannel[params.channel];

  if (!targetValue) {
    throw new Error(
      params.channel === "sms"
        ? "SMS OTP is not available for this account yet."
        : "Email OTP is not available for this account yet.",
    );
  }

  return targetValue;
}

export async function resolveOtpAuthenticatedDestination(params: {
  user: Pick<User, "id" | "user_metadata">;
  role: AuthOtpRole;
  nextPath?: string;
}): Promise<string> {
  if (params.role === "doctor") {
    const profile = await getDoctorProfileByUserId(params.user.id);
    return resolveSignedInDestination(
      "doctor",
      params.nextPath,
      Boolean(profile),
    );
  }

  const profile = await getPatientProfileByUserId(params.user.id);
  const fullName = getPatientFullNameFromUser(params.user);
  const onboardingStatus = getPatientOnboardingStatus({
    fullName,
    profile,
  });

  if (!onboardingStatus.complete) {
    return buildOnboardingHref("healie", params.nextPath);
  }

  const consultationStatus = getPatientConsultationProfileStatus({
    fullName,
    profile,
  });

  return resolveSignedInDestination(
    "healie",
    params.nextPath,
    consultationStatus.complete,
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
