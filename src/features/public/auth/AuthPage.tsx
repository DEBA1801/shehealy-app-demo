"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/features/public/auth/AuthPage.module.css";
import {
  getSignupNoSessionMessage,
  isDuplicateSignupResult,
} from "@/src/features/public/auth/signupResult";
import {
  PublicSiteHeader,
  publicHomepageNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { performGlobalSignOut } from "@/src/shared/lib/clientSignOut";
import { getClientSession } from "@/src/shared/lib/clientSession";
import {
  buildAdminAuthHref,
  buildOnboardingHref,
  normalizeAuthTypeHint,
  resolveAuthenticatedDestination,
  verifyAdminSession,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";
import {
  getOtpIdentifierType,
  normalizeOtpEmail,
  type AuthOtpChannel,
} from "@/src/shared/lib/authOtp";

type AuthMode = "signin" | "signup" | "forgot";
type AuthStep = "role" | "form";
type AuthStepDirection = "forward" | "backward";
type OtpStep = "identify" | "verify";

type AuthPageProps = {
  nextPath?: string;
  typeHint?: string;
};

type FieldIconName = "healer" | "email" | "healie" | "lock" | "user";

type OtpRequestResponse =
  | {
      success: true;
      otp_sent: boolean;
      available_channels: AuthOtpChannel[];
      selected_channel: AuthOtpChannel | null;
      masked_destination: string | null;
      normalized_identifier: string;
    }
  | {
      error: string;
    };

type OtpVerifyResponse =
  | {
      success: true;
      access_token: string;
      refresh_token: string;
      destination: string;
    }
  | {
      error: string;
    };

function normalizeNextPath(nextPath?: string): string | undefined {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return undefined;
  }

  return nextPath;
}

function isProfilePermissionDeniedError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes("permission denied for view healer_profiles") ||
      error.message.includes("permission denied for view healer_profiles") ||
      error.message.includes("permission denied"))
  );
}

function FieldIcon({ name }: { name: FieldIconName }) {
  if (name === "healer") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M9 5v5a3 3 0 0 0 6 0V5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <path
          d="M12 13v2.5a3.5 3.5 0 1 0 7 0V14"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <circle
          cx="19"
          cy="14"
          r="1.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "email") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <path
          d="m5 8 6.136 4.602a1.5 1.5 0 0 0 1.728 0L19 8"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "lock") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M8 10V8a4 4 0 1 1 8 0v2"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <rect
          x="5"
          y="10"
          width="14"
          height="10"
          rx="2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M12 13.5v3"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (name === "healie") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 20.25s-6.75-4.2-6.75-9.18A3.82 3.82 0 0 1 9.07 7.25c1.18 0 2.3.55 2.93 1.48.63-.93 1.75-1.48 2.93-1.48a3.82 3.82 0 0 1 3.82 3.82c0 4.98-6.75 9.18-6.75 9.18Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M5 19a7 7 0 0 1 14 0"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 5C7 5 2.73 8.11 1 12.46c1.73 4.35 6 7.54 11 7.54s9.27-3.19 11-7.54C21.27 8.11 17 5 12 5Z"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <circle
          cx="12"
          cy="12"
          r="2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3 3l18 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
        fill="none"
      />
      <path
        d="M10.584 10.587A2.5 2.5 0 0 0 12 15c1.38 0 2.5-1.12 2.5-2.5 0-.554-.184-1.063-.5-1.482"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M9.513 5.73c.881-.36 1.86-.57 2.987-.57 5 0 9.27 3.11 11 7.46-.595 1.494-1.635 2.793-2.974 3.75M5.106 7.697C4.054 8.84 3.264 10.24 2.905 11.82c1.73 4.35 6 7.54 11 7.54.844 0 1.663-.053 2.458-.153"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function LoadingSpinner() {
  return <span className={styles.loadingSpinner} aria-hidden="true" />;
}

function getModeSummary(params: {
  mode: AuthMode;
  signupUsesPassword: boolean;
  signInIdentifierType: "email" | "phone" | null;
  signInUsesMagicLink: boolean;
}): {
  title: string;
  subtitle: string;
  stepLabel: string;
} {
  if (params.mode === "forgot") {
    return {
      title: "Reset your password",
      subtitle: "Enter your email address and we'll send you a reset link.",
      stepLabel: "Reset password",
    };
  }

  if (params.mode === "signin") {
    if (params.signInIdentifierType === "phone") {
      return {
        title: "Sign-in",
        subtitle: "We'll text a one-time code to your phone number.",
        stepLabel: "One-time code",
      };
    }

    return {
      title: "Sign-in",
      subtitle: params.signInUsesMagicLink
        ? "We'll send a secure sign-in link to your email."
        : "Use your email and password to continue.",
      stepLabel: params.signInUsesMagicLink ? "Magic link" : "Password",
    };
  }

  return {
    title: "Sign-up",
    subtitle: params.signupUsesPassword
      ? "Enter your details to get started."
      : "Enter your details and we'll send a verification code to your phone.",
    stepLabel: params.signupUsesPassword ? "Sign-up" : "Verify phone",
  };
}

type RoleSelectStepProps = {
  userType: AuthUserType;
  onSelect: (nextUserType: AuthUserType) => void;
};

function RoleSelectStep({ userType, onSelect }: RoleSelectStepProps) {
  return (
    <>
      <div className={styles.formHeader}>
        <p className={styles.stepTag}>Choose your path</p>
        <h1 className={styles.pageTitle}>Healie or Healer</h1>
        <h2 className={styles.formTitle}>Start with the role that fits you</h2>
        <p className={styles.formSubtext}>
          Choose whether you're continuing as a healie or a healer.
        </p>
        <p className={`${styles.formSubtext} ${styles.stepIntro}`}>
          You&apos;ll choose Sign-in or Sign-up next.
        </p>
      </div>

      <div className={styles.groupBlock}>
        <div className={styles.roleGrid}>
          <button
            className={`${styles.roleCard} ${
              userType === "healie" ? styles.roleCardActive : ""
            }`.trim()}
            type="button"
            onClick={() => onSelect("healie")}
          >
            <span className={styles.roleImageWrap}>
              <Image
                src="/images/auth/healie-login.png"
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 360px"
                className={styles.roleImage}
              />
              <span className={styles.roleImageBadge}>
                <span className={styles.roleIcon}>
                  <FieldIcon name="healie" />
                </span>
              </span>
            </span>
            <span className={styles.roleLabel}>Healie</span>
            <span className={styles.roleCopy}>
              if you're a healie and here to seek professional support.
            </span>
          </button>
          <button
            className={`${styles.roleCard} ${
              userType === "healer"
                ? styles.roleCardActive
                : ""
            }`.trim()}
            type="button"
            onClick={() => onSelect("healer")}
          >
            <span className={styles.roleImageWrap}>
              <Image
                src="/images/auth/healer-login.png"
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 360px"
                className={styles.roleImage}
              />
              <span className={styles.roleImageBadge}>
                <span className={styles.roleIcon}>
                  <FieldIcon name="healer" />
                </span>
              </span>
            </span>
            <span className={styles.roleLabel}>Healer</span>
            <span className={styles.roleCopy}>
              if you're a care-giver and here to help.
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

type RoleAuthStepProps = {
  children: ReactNode;
  error: string | null;
  info: string | null;
  mode: AuthMode;
  modeSummary: ReturnType<typeof getModeSummary>;
  onBack: () => void;
  onModeChange: (nextMode: "signin" | "signup") => void;
  showBackButton: boolean;
  userType: AuthUserType;
};

function RoleAuthStep({
  children,
  error,
  info,
  mode,
  modeSummary,
  onBack,
  onModeChange,
  showBackButton,
  userType,
}: RoleAuthStepProps) {
  const stepContext =
    userType === "healie" ? "Continue as Healie" : "Continue as Healer";

  return (
    <>
      <div className={styles.stepBackRow}>
        {showBackButton ? (
          <button
            type="button"
            className={styles.stepBackButton}
            onClick={onBack}
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <p className={styles.stepContext}>
          {stepContext}
        </p>
      </div>

      <div className={styles.formHeader}>
        <p className={styles.stepTag}>{modeSummary.stepLabel}</p>
        <h1 className={styles.pageTitle}>{modeSummary.title}</h1>
        <h2 className={styles.formTitle}>
          {mode === "signup"
            ? "It only takes a minute"
            : mode === "signin"
              ? "Choose how you want to continue"
              : "We'll email you a reset link"}
        </h2>
        <p className={styles.formSubtext}>{modeSummary.subtitle}</p>
      </div>

      {error ? (
        <div className={`${styles.statusCard} ${styles.errorCard}`}>
          {error}
        </div>
      ) : null}
      {info ? (
        <div className={`${styles.statusCard} ${styles.infoCard}`}>{info}</div>
      ) : null}

      {mode !== "forgot" ? (
        <div className={styles.modeGroup}>
          <div className={styles.modeRow}>
            <button
              className={`${styles.modeButton} ${mode === "signin" ? styles.modeButtonActive : ""}`.trim()}
              type="button"
              onClick={() => onModeChange("signin")}
            >
              Sign-in
            </button>
            <button
              className={`${styles.modeButton} ${mode === "signup" ? styles.modeButtonActive : ""}`.trim()}
              type="button"
              onClick={() => onModeChange("signup")}
            >
              Sign-up
            </button>
          </div>
        </div>
      ) : null}

      {children}
    </>
  );
}

export default function AuthPage({ nextPath, typeHint }: AuthPageProps) {
  const router = useRouter();
  const resolvedNextPath = useMemo(
    () => normalizeNextPath(nextPath),
    [nextPath],
  );
  const hasExplicitTypeHint =
    typeHint === "healie" || typeHint === "healer" || typeHint === "healer";

  const [mode, setMode] = useState<AuthMode>("signin");
  const [authStep, setAuthStep] = useState<AuthStep>("role");
  const [authStepDirection, setAuthStepDirection] =
    useState<AuthStepDirection>("forward");
  const [otpStep, setOtpStep] = useState<OtpStep>("identify");
  const [userType, setUserType] = useState<AuthUserType>(
    normalizeAuthTypeHint(typeHint),
  );
  const [loading, setLoading] = useState(true);
  const [existingSessionDestination, setExistingSessionDestination] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [normalizedIdentifier, setNormalizedIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [availableChannels, setAvailableChannels] = useState<AuthOtpChannel[]>(
    [],
  );
  const [selectedChannel, setSelectedChannel] = useState<AuthOtpChannel | null>(
    null,
  );
  const [maskedDestination, setMaskedDestination] = useState<string | null>(
    null,
  );
  const [usePasswordFallback, setUsePasswordFallback] = useState(false);
  const [useMagicLinkForSignIn, setUseMagicLinkForSignIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [healieConsentAccepted, setHealieConsentAccepted] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const markAllTouched = () => {
    setTouched({
      email: true,
      password: true,
      fullName: true,
      identifier: true,
      phoneNumber: true,
      otpCode: true,
    });
  };

  const isEmailInvalid =
    touched.email &&
    (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

  const isFullNameInvalid = touched.fullName && !fullName.trim();

  const isPasswordInvalid =
    touched.password && (!password.trim() || password.length < 6);

  const isPhoneNumberInvalid = touched.phoneNumber && !phoneNumber.trim();

  const isOtpCodeInvalid =
    touched.otpCode && (!otpCode.trim() || otpCode.trim().length !== 6);

  const isIdentifierInvalid = useMemo(() => {
    if (!touched.identifier) return false;
    const val = identifier.trim();
    if (!val) return true;
    if (mode === "signup") {
      return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    }
    const type = getOtpIdentifierType(val);
    if (type === "phone") {
      return false;
    }
    if (val.includes("@")) {
      return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    }
    return false;
  }, [touched.identifier, identifier, mode]);

  const signInIdentifierType = getOtpIdentifierType(identifier);
  const signInUsesPhoneOtp =
    mode === "signin" && signInIdentifierType === "phone";
  const signInUsesMagicLink =
    mode === "signin" &&
    signInIdentifierType !== "phone" &&
    useMagicLinkForSignIn;
  const signInUsesPassword =
    mode === "signin" &&
    signInIdentifierType !== "phone" &&
    !useMagicLinkForSignIn;
  const signupUsesPassword = mode === "signup" && usePasswordFallback;
  const showPasswordAuthForm =
    mode === "signin" ? signInUsesPassword : signupUsesPassword;

  const modeSummary = useMemo(
    () =>
      getModeSummary({
        mode,
        signupUsesPassword,
        signInIdentifierType,
        signInUsesMagicLink,
      }),
    [mode, signInIdentifierType, signInUsesMagicLink, signupUsesPassword],
  );

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      setLoading(true);

      try {
        const session = await getClientSession();

        if (!session?.access_token) {
          if (active) {
            setLoading(false);
          }
          return;
        }

        const hasAdminAccess = await verifyAdminSession(session.access_token);

        if (hasAdminAccess) {
          router.replace(buildAdminAuthHref());
          return;
        }

        const destination = await resolveAuthenticatedDestination({
          accessToken: session.access_token,
          userRole: session.user.user_metadata?.role,
          userEmail: session.user.email,
          nextPath: resolvedNextPath,
          typeHint: userType,
          trustTypeHint: hasExplicitTypeHint,
        });

        if (active) {
          setExistingSessionDestination(destination);
          setLoading(false);
        }
      } catch (caughtError) {
        if (!active) {
          return;
        }

        if (isProfilePermissionDeniedError(caughtError)) {
          setLoading(false);
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Something went wrong while checking your session.",
        );
        setLoading(false);
      }
    }

    void hydrateSession();

    return () => {
      active = false;
    };
  }, [resolvedNextPath, router, userType]);

  useEffect(() => {
    setOtpStep("identify");
    setOtpCode("");
    setAvailableChannels([]);
    setSelectedChannel(null);
    setMaskedDestination(null);
    setNormalizedIdentifier("");
    setError(null);
    setInfo(null);
    setTouched({});
  }, [mode, userType, useMagicLinkForSignIn, usePasswordFallback]);

  function getOptionalContactPayload() {
    return {
      email: mode === "signup" ? identifier.trim() || null : null,
      phone_number: phoneNumber.trim() || null,
    };
  }

  async function syncSelectedAuthRole(
    accessToken: string,
    role: AuthUserType,
  ) {
    const response = await fetch("/api/auth/role", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    });
    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      throw new Error(data.error ?? "Unable to prepare your account role.");
    }

    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed.session;
  }

  async function requestOtp(channelOverride?: AuthOtpChannel) {
    if (!identifier.trim()) {
      throw new Error("Please enter your email address or phone number.");
    }

    if (mode === "signup" && !fullName.trim()) {
      throw new Error("Please add your full name before continuing.");
    }

    if (
      mode === "signup" &&
      userType === "healie" &&
      !healieConsentAccepted
    ) {
      throw new Error(
        "Please accept the healie consent checkbox to create your account.",
      );
    }

    const response = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: userType,
        mode,
        identifier,
        channel: channelOverride ?? selectedChannel,
        full_name: fullName.trim(),
        ...getOptionalContactPayload(),
      }),
    });

    const data = (await response.json()) as OtpRequestResponse;

    if (!response.ok || "error" in data) {
      throw new Error(
        "error" in data ? data.error : "Unable to send the verification code.",
      );
    }

    setAvailableChannels(data.available_channels);
    setSelectedChannel(data.selected_channel);
    setNormalizedIdentifier(data.normalized_identifier);
    setMaskedDestination(data.masked_destination);

    if (data.otp_sent) {
      setOtpStep("verify");
      if (mode === "signin" && signInIdentifierType === "email") {
        setInfo(
          data.masked_destination
            ? `We sent a secure sign-in link or code to ${data.masked_destination}.`
            : "We sent your secure sign-in link or code.",
        );
        return;
      }

      setInfo(
        data.masked_destination
          ? `We sent a verification code to ${data.masked_destination}.`
          : "We sent your verification code.",
      );
      return;
    }

    setInfo(
      mode === "signup"
        ? "Choose where to send your code."
        : "We couldn't determine where to send your sign-in code.",
    );
  }

  async function handleOtpStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    markAllTouched();
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      await requestOtp();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to send the verification code.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleOtpVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    markAllTouched();
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      if (!selectedChannel) {
        throw new Error("Please choose a verification channel to receive your code.");
      }

      if (!otpCode.trim()) {
        throw new Error("Please enter the verification code sent to your device.");
      }

      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: userType,
          mode,
          identifier: normalizedIdentifier || identifier,
          channel: selectedChannel,
          code: otpCode.trim(),
          next_path: resolvedNextPath,
          full_name: fullName.trim(),
          ...getOptionalContactPayload(),
        }),
      });

      const data = (await response.json()) as OtpVerifyResponse;

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Unable to verify the code.",
        );
      }

      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });

      router.replace(data.destination);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to verify the code.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleResendCode() {
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      await requestOtp(selectedChannel ?? undefined);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to resend the verification code.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    markAllTouched();
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      if (mode === "forgot") {
        if (!email.trim()) {
          throw new Error("Please enter your email address.");
        }

        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/reset-password`,
          },
        );

        if (resetError) {
          throw resetError;
        }

        setInfo(
          "If an account exists for that email, you will receive a password reset link shortly. Please check your inbox and spam folder.",
        );
        return;
      }

      if (mode === "signup" && !fullName.trim()) {
        throw new Error(
          "Please enter your full name to create an account.",
        );
      }

      if (
        mode === "signup" &&
      userType === "healie" &&
      !healieConsentAccepted
    ) {
      throw new Error(
        "Please accept the healie consent checkbox to create your account.",
      );
    }

      if (mode === "signin") {
        const normalizedEmail = normalizeOtpEmail(identifier);

        if (!normalizedEmail || !password.trim()) {
          throw new Error("Please enter a valid email address and password.");
        }

        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });

        if (signInError) {
          throw signInError;
        }

        if (!data.session?.access_token) {
          throw new Error("We couldn't start your session. Please try signing in again.");
        }

        const hasAdminAccess = await verifyAdminSession(
          data.session.access_token,
        );

        if (hasAdminAccess) {
          await performGlobalSignOut();
          router.replace(buildAdminAuthHref());
          return;
        }

        const refreshedSession = await syncSelectedAuthRole(
          data.session.access_token,
          userType,
        );
        const resolvedAccessToken =
          refreshedSession?.access_token ?? data.session.access_token;
        const resolvedUserRole =
          refreshedSession?.user.user_metadata?.role ?? userType;

        const fallbackDestination =
          resolvedNextPath ??
          (userType === "healer"
            ? "/healer"
            : "/healie");

        try {
          const destination = await resolveAuthenticatedDestination({
            accessToken: resolvedAccessToken,
            userRole: resolvedUserRole,
            userEmail: refreshedSession?.user.email ?? data.user?.email,
            nextPath: resolvedNextPath,
            typeHint: userType,
            trustTypeHint: true,
          });

          router.replace(destination);
          return;
        } catch (caughtResolveError) {
          if (isProfilePermissionDeniedError(caughtResolveError)) {
            router.replace(fallbackDestination);
            return;
          }

          throw caughtResolveError;
        }
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            ...(userType === "healie"
              ? {
                  role: "healie",
                  consent_to_ai: true,
                  consent_to_data_processing: true,
                  registration_consent_accepted_at: new Date().toISOString(),
                }
              : {}),
            ...(userType === "healer"
              ? { role: "healer" }
              : {}),
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (!data.session?.access_token) {
        const duplicateSignup = isDuplicateSignupResult(data);
        const noSessionMessage = getSignupNoSessionMessage({
          userType,
          duplicateSignup,
        });

        if (duplicateSignup) {
          throw new Error(noSessionMessage);
        }

        setInfo(noSessionMessage);
        return;
      }

      router.replace(buildOnboardingHref(userType, resolvedNextPath));
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while signing you in.",
      );
    } finally {
      setPending(false);
    }
  }

  function handleRoleSelection(nextUserType: AuthUserType) {
    setUserType(nextUserType);
    setAuthStepDirection("forward");
    setAuthStep("form");
    setError(null);
    setInfo(null);
  }

  function handleBackToRoleSelection() {
    setAuthStepDirection("backward");
    setAuthStep("role");
    setMode("signin");
    setUsePasswordFallback(false);
    setUseMagicLinkForSignIn(false);
    setShowPassword(false);
    setOtpStep("identify");
    setOtpCode("");
    setAvailableChannels([]);
    setSelectedChannel(null);
    setMaskedDestination(null);
    setNormalizedIdentifier("");
    setError(null);
    setInfo(null);
  }

  function handleModeChange(nextMode: "signin" | "signup") {
    setMode(nextMode);
    if (nextMode === "signin") {
      setUseMagicLinkForSignIn(false);
    }
    setError(null);
    setInfo(null);
  }

  function renderAltAccessCard() {
    if (mode !== "signin" || signInIdentifierType === "phone") {
      return null;
    }

    return (
      <div className={styles.altAccessCard}>
        <div>
          <p className={styles.altAccessTitle}>
            {useMagicLinkForSignIn
              ? "Prefer email + password?"
              : "Prefer a password-free sign-in?"}
          </p>
          <p className={styles.altAccessBody}>
            {useMagicLinkForSignIn
              ? "Switch back to your password at any time."
              : "We'll send a secure sign-in link to your email."}
          </p>
        </div>
        <button
          type="button"
          className={styles.altAccessButton}
          onClick={() => {
            setUseMagicLinkForSignIn((current) => !current);
            setError(null);
            setInfo(null);
          }}
        >
          {useMagicLinkForSignIn ? "Use password" : "Use magic link"}
        </button>
      </div>
    );
  }

  return (
    <>
      <main className={styles.shell}>
        <div className={styles.layout}>
          <PublicSiteHeader
            navLinks={publicHomepageNavLinks.map((link) => ({ ...link }))}
            currentPath="/auth?type=healie"
          />

          {existingSessionDestination ? (
            <div className={styles.sessionBanner}>
              <p className={styles.sessionBannerText}>
                You're already signed in.
              </p>
              <Link
                href={existingSessionDestination}
                className={styles.sessionBannerLink}
              >
                Go to Dashboard
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M5.5 3L9.5 7l-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          ) : null}
          <section
            className={`${styles.formCard} ${
              authStep === "role" && !loading ? styles.formCardWide : ""
            }`.trim()}
          >
            {loading ? (
              <div className={styles.formHeader}>
                <p className={styles.stepTag}>Checking your session</p>
                <h1 className={styles.pageTitle}>Opening your account</h1>
                <h2 className={styles.formTitle}>Just a moment</h2>
                <p className={styles.formSubtext}>
                  We're checking whether you're already signed in.
                </p>
              </div>
            ) : (
              <div
                key={`${authStep}-${authStepDirection}`}
                className={`${styles.stage} ${
                  authStepDirection === "forward"
                    ? styles.stageForward
                    : styles.stageBackward
                }`.trim()}
              >
                {authStep === "role" ? (
                  <RoleSelectStep
                    userType={userType}
                    onSelect={handleRoleSelection}
                  />
                ) : (
                  <RoleAuthStep
                    error={error}
                    info={info}
                    mode={mode}
                    modeSummary={modeSummary}
                    onBack={handleBackToRoleSelection}
                    onModeChange={handleModeChange}
                    showBackButton={true}
                    userType={userType}
                  >
                  {mode === "forgot" ? (
                    <form
                      className={styles.form}
                      onSubmit={handlePasswordSubmit}
                    >
                      <label className={styles.field}>
                        <span className={styles.label}>Email address</span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="email" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            onBlur={() => markTouched("email")}
                            placeholder="you@example.com"
                            disabled={pending}
                            required
                            aria-invalid={isEmailInvalid ? "true" : "false"}
                            aria-describedby={isEmailInvalid ? "email-error" : undefined}
                          />
                        </div>
                        {isEmailInvalid && (
                          <div className={styles.errorMsg} id="email-error" role="alert">
                            <span aria-hidden="true">⚠️</span> Please enter a valid email address.
                          </div>
                        )}
                      </label>

                      <div className={styles.actions}>
                        <button
                          className={styles.primaryButton}
                          type="submit"
                          disabled={pending}
                        >
                          <span className={styles.buttonContent}>
                            {pending ? <LoadingSpinner /> : null}
                            <span>
                              {pending ? "Sending reset link..." : "Send link"}
                            </span>
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => {
                          setMode("signin");
                          setError(null);
                          setInfo(null);
                          setUsePasswordFallback(true);
                        }}
                      >
                        Back to sign in
                      </button>
                    </form>
                  ) : showPasswordAuthForm ? (
                    <form
                      className={styles.form}
                      onSubmit={handlePasswordSubmit}
                    >
                      {mode === "signup" ? (
                        <label className={styles.field}>
                          <span className={styles.label}>Full name</span>
                          <div className={styles.inputShell}>
                            <span className={styles.inputIcon}>
                              <FieldIcon name="user" />
                            </span>
                            <input
                              className={`${styles.input} ${styles.inputWithIcon}`}
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(event) =>
                                setFullName(event.target.value)
                              }
                              onBlur={() => markTouched("fullName")}
                              placeholder={
                                userType === "healer"
                                  ? "Dr. Jane Doe"
                                  : "Your full name"
                              }
                              disabled={pending}
                              required
                              aria-invalid={isFullNameInvalid ? "true" : "false"}
                              aria-describedby={isFullNameInvalid ? "fullName-error" : undefined}
                            />
                          </div>
                          {isFullNameInvalid && (
                            <div className={styles.errorMsg} id="fullName-error" role="alert">
                              <span aria-hidden="true">⚠️</span> Please enter your full name.
                            </div>
                          )}
                        </label>
                      ) : null}

                      <label className={styles.field}>
                        <span className={styles.label}>
                          {mode === "signin"
                            ? "Email or phone number"
                            : "Email address"}
                        </span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="email" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type={mode === "signin" ? "text" : "email"}
                            autoComplete={
                              mode === "signin" ? "username" : "email"
                            }
                            value={mode === "signin" ? identifier : email}
                            onChange={(event) =>
                              mode === "signin"
                                ? setIdentifier(event.target.value)
                                : setEmail(event.target.value)
                            }
                            onBlur={() => markTouched(mode === "signin" ? "identifier" : "email")}
                            placeholder={
                              mode === "signin"
                                ? "you@example.com or +91 98765 43210"
                                : "you@example.com"
                            }
                            disabled={pending}
                            required
                            aria-invalid={(mode === "signin" ? isIdentifierInvalid : isEmailInvalid) ? "true" : "false"}
                            aria-describedby={
                              mode === "signin"
                                ? (isIdentifierInvalid ? "identifier-error" : undefined)
                                : (isEmailInvalid ? "email-error" : undefined)
                            }
                          />
                        </div>
                        {mode === "signin"
                          ? isIdentifierInvalid && (
                              <div className={styles.errorMsg} id="identifier-error" role="alert">
                                <span aria-hidden="true">⚠️</span> Please enter a valid email address or phone number.
                              </div>
                            )
                          : isEmailInvalid && (
                              <div className={styles.errorMsg} id="email-error" role="alert">
                                <span aria-hidden="true">⚠️</span> Please enter a valid email address.
                              </div>
                            )}
                      </label>

                      {mode === "signin" ? (
                        <p className={styles.formSubtext}>
                          Use your email and password to continue.
                        </p>
                      ) : null}

                      <label className={styles.field}>
                        <span className={styles.label}>Password</span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="lock" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type={showPassword ? "text" : "password"}
                            autoComplete={
                              mode === "signup"
                                ? "new-password"
                                : "current-password"
                            }
                            value={password}
                            onChange={(event) =>
                              setPassword(event.target.value)
                            }
                            onBlur={() => markTouched("password")}
                            placeholder="At least 6 characters"
                            disabled={pending}
                            required
                            minLength={6}
                            aria-invalid={isPasswordInvalid ? "true" : "false"}
                            aria-describedby={isPasswordInvalid ? "password-error" : undefined}
                          />
                          <button
                            type="button"
                            className={styles.passwordToggle}
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            disabled={pending}
                          >
                            <EyeIcon open={showPassword} />
                          </button>
                        </div>
                        {isPasswordInvalid && (
                          <div className={styles.errorMsg} id="password-error" role="alert">
                            <span aria-hidden="true">⚠️</span> Password must be at least 6 characters.
                          </div>
                        )}
                      </label>

                      {mode === "signin" ? (
                        <button
                          type="button"
                          className={styles.forgotLink}
                          onClick={() => {
                            setMode("forgot");
                            setError(null);
                            setInfo(null);
                          }}
                        >
                          Forgot password?
                        </button>
                      ) : null}

                      {mode === "signup" && userType === "healie" ? (
                        <label className={styles.checkboxRow}>
                          <input
                            className={styles.checkbox}
                            type="checkbox"
                            checked={healieConsentAccepted}
                            onChange={(event) =>
                              setHealieConsentAccepted(event.target.checked)
                            }
                            disabled={pending}
                          />
                          <span className={styles.checkboxText}>
                            I agree that Eiva can use my information to
                            support AI support, secure storage, and future care
                            continuity.
                          </span>
                        </label>
                      ) : null}

                      {mode === "signin" ? renderAltAccessCard() : null}

                      <div className={styles.actions}>
                        <button
                          className={styles.primaryButton}
                          type="submit"
                          disabled={pending}
                        >
                          <span className={styles.buttonContent}>
                            {pending ? <LoadingSpinner /> : null}
                            <span>
                              {pending
                                ? mode === "signup"
                                  ? "Creating account..."
                                  : "Signing in..."
                                : mode === "signup"
                                  ? "Create account"
                                  : "Sign in"}
                            </span>
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : otpStep === "identify" ? (
                    <form className={styles.form} onSubmit={handleOtpStart}>
                      {mode === "signup" ? (
                        <label className={styles.field}>
                          <span className={styles.label}>Full name</span>
                          <div className={styles.inputShell}>
                            <span className={styles.inputIcon}>
                              <FieldIcon name="user" />
                            </span>
                            <input
                              className={`${styles.input} ${styles.inputWithIcon}`}
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(event) =>
                                setFullName(event.target.value)
                              }
                              onBlur={() => markTouched("fullName")}
                              placeholder={
                                userType === "healer"
                                  ? "Dr. Jane Doe"
                                  : "Your full name"
                              }
                              disabled={pending}
                              required
                              aria-invalid={isFullNameInvalid ? "true" : "false"}
                              aria-describedby={isFullNameInvalid ? "fullName-error" : undefined}
                            />
                          </div>
                          {isFullNameInvalid && (
                            <div className={styles.errorMsg} id="fullName-error" role="alert">
                              <span aria-hidden="true">⚠️</span> Please enter your full name.
                            </div>
                          )}
                        </label>
                      ) : null}

                      <label className={styles.field}>
                        <span className={styles.label}>
                          {mode === "signup"
                            ? "Email address"
                            : "Email or phone number"}
                        </span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="email" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type="text"
                            autoComplete="username"
                            value={identifier}
                            onChange={(event) =>
                              setIdentifier(event.target.value)
                            }
                            onBlur={() => markTouched("identifier")}
                            placeholder={
                              mode === "signup"
                                ? "you@example.com"
                                : "you@example.com or +91 98765 43210"
                            }
                            disabled={pending}
                            required
                            aria-invalid={isIdentifierInvalid ? "true" : "false"}
                            aria-describedby={isIdentifierInvalid ? "identifier-error" : undefined}
                          />
                        </div>
                        {isIdentifierInvalid && (
                          <div className={styles.errorMsg} id="identifier-error" role="alert">
                            <span aria-hidden="true">⚠️</span> {mode === "signup" ? "Please enter a valid email address." : "Please enter a valid email address or phone number."}
                          </div>
                        )}
                      </label>

                      {mode === "signup" ? (
                        <label className={styles.field}>
                          <span className={styles.label}>Phone number</span>
                          <div className={styles.inputShell}>
                            <span className={styles.inputIcon}>
                              <FieldIcon name="user" />
                            </span>
                            <input
                              className={`${styles.input} ${styles.inputWithIcon}`}
                              type="tel"
                              autoComplete="tel"
                              value={phoneNumber}
                              onChange={(event) =>
                                setPhoneNumber(event.target.value)
                              }
                              onBlur={() => markTouched("phoneNumber")}
                              placeholder="+91 98765 43210"
                              disabled={pending}
                              required
                              aria-invalid={isPhoneNumberInvalid ? "true" : "false"}
                              aria-describedby={isPhoneNumberInvalid ? "phoneNumber-error" : undefined}
                            />
                          </div>
                          {isPhoneNumberInvalid && (
                            <div className={styles.errorMsg} id="phoneNumber-error" role="alert">
                              <span aria-hidden="true">⚠️</span> Please enter a valid phone number.
                            </div>
                          )}
                        </label>
                      ) : null}

                      {mode === "signup" ? (
                        <p className={styles.formSubtext}>
                          We&apos;ll send the verification code to your phone.
                        </p>
                      ) : signInUsesPhoneOtp ? (
                        <p className={styles.formSubtext}>
                          We&apos;ll text a one-time code to this number.
                        </p>
                      ) : (
                        <p className={styles.formSubtext}>
                          We&apos;ll send a secure sign-in link to your email.
                        </p>
                      )}

                      {mode === "signup" && availableChannels.length > 1 ? (
                        <div className={styles.field}>
                          <span className={styles.label}>
                            Choose where to receive your code
                          </span>
                          <div className={styles.signInChoiceRow}>
                            {availableChannels.map((channel) => (
                              <button
                                key={channel}
                                type="button"
                                className={`${styles.signInChoiceButton} ${
                                  selectedChannel === channel
                                    ? styles.signInChoiceButtonActive
                                    : ""
                                }`.trim()}
                                onClick={() => {
                                  setSelectedChannel(channel);
                                  setError(null);
                                  setInfo(null);
                                }}
                                disabled={pending}
                              >
                                {channel === "email"
                                  ? "Send by email"
                                  : "Send by text"}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {mode === "signup" && userType === "healie" ? (
                        <label className={styles.checkboxRow}>
                          <input
                            className={styles.checkbox}
                            type="checkbox"
                            checked={healieConsentAccepted}
                            onChange={(event) =>
                              setHealieConsentAccepted(event.target.checked)
                            }
                            disabled={pending}
                          />
                          <span className={styles.checkboxText}>
                            I agree that Eiva can use my information to
                            support AI support, secure storage, and future care
                            continuity.
                          </span>
                        </label>
                      ) : null}

                      {mode === "signin" ? renderAltAccessCard() : null}

                      <div className={styles.actions}>
                        <button
                          className={styles.primaryButton}
                          type="submit"
                          disabled={pending}
                        >
                          <span className={styles.buttonContent}>
                            {pending ? <LoadingSpinner /> : null}
                            <span>
                              {pending
                                ? mode === "signin" && !signInUsesPhoneOtp
                                  ? "Sending magic link..."
                                  : "Sending code..."
                                : mode === "signin" && !signInUsesPhoneOtp
                                  ? "Send magic link"
                                  : "Send code"}
                            </span>
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form className={styles.form} onSubmit={handleOtpVerify}>
                      <label className={styles.field}>
                        <span className={styles.label}>
                          Enter your verification code
                        </span>
                        <div className={styles.inputShell}>
                          <span className={styles.inputIcon}>
                            <FieldIcon name="lock" />
                          </span>
                          <input
                            className={`${styles.input} ${styles.inputWithIcon}`}
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            value={otpCode}
                            onChange={(event) => setOtpCode(event.target.value)}
                            onBlur={() => markTouched("otpCode")}
                            placeholder="6-digit code"
                            disabled={pending}
                            required
                            pattern="[0-9]{6}"
                            aria-invalid={isOtpCodeInvalid ? "true" : "false"}
                            aria-describedby={isOtpCodeInvalid ? "otpCode-error" : undefined}
                          />
                        </div>
                        {isOtpCodeInvalid && (
                          <div className={styles.errorMsg} id="otpCode-error" role="alert">
                            <span aria-hidden="true">⚠️</span> Verification code must be exactly 6 digits.
                          </div>
                        )}
                      </label>

                      {maskedDestination ? (
                        <p className={styles.formSubtext}>
                          We sent your code to {maskedDestination}.
                        </p>
                      ) : null}

                      <div className={styles.actions}>
                        <button
                          className={styles.primaryButton}
                          type="submit"
                          disabled={pending}
                        >
                          <span className={styles.buttonContent}>
                            {pending ? <LoadingSpinner /> : null}
                            <span>{pending ? "Verifying..." : "Verify"}</span>
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => {
                          void handleResendCode();
                        }}
                        disabled={pending}
                      >
                        Resend code
                      </button>
                      <button
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => {
                          setOtpStep("identify");
                          setOtpCode("");
                          setError(null);
                          setInfo(null);
                        }}
                        disabled={pending}
                      >
                        Go back
                      </button>
                    </form>
                  )}
                  </RoleAuthStep>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
      <MinimalFooter />
    </>
  );
}
