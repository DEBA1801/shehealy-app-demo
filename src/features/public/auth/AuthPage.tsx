"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { supabase } from "@/lib/supabase";
import styles from "@/src/features/public/auth/AuthPage.module.css";
import {
  PublicSiteHeader,
  publicHomepageNavLinks,
} from "@/src/features/public/homepage/PublicSiteHeader";
import { MinimalFooter } from "@/src/features/public/homepage/MinimalFooter";
import { getClientSession } from "@/src/shared/lib/clientSession";
import {
  buildAdminAuthHref,
  normalizeAuthTypeHint,
  resolveAuthenticatedDestination,
  verifyAdminSession,
  type AuthUserType,
} from "@/src/shared/lib/authRouting";
import {
  normalizeOtpEmail,
  normalizeOtpPhoneNumber,
} from "@/src/shared/lib/authOtp";
import { SUCCESS_TOAST_AUTO_DISMISS_MS } from "@/src/shared/lib/toast";
import { trackAuthenticationSuccess } from "@/src/shared/lib/analytics";

const OTP_CODE_LENGTH = 6;
const AUTH_SUCCESS_ROUTE_DELAY_MS = 650;

type AuthMode = "signin" | "signup";
type AuthStep = "role" | "form";
type AuthStepDirection = "forward" | "backward";
type OtpStep = "identify" | "verify";

type AuthPageProps = {
  nextPath?: string;
  typeHint?: string;
};

type FieldIconName = "healer" | "email" | "healie" | "user" | "lock";

type OtpRequestResponse =
  | {
      success: true;
      otp_sent: boolean;
      masked_destination: string;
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
      <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: "20px", height: "20px" }}>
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
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: "20px", height: "20px" }}>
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

function getModeSummary(mode: AuthMode, authMethod: "otp" | "password" | "forgot"): {
  title: string;
  subtitle: string;
  stepLabel: string;
  formTitle: string;
} {
  if (authMethod === "forgot") {
    return {
      title: "Reset password",
      subtitle: "Enter your email address to receive a password reset link.",
      stepLabel: "Reset Password",
      formTitle: "Reset password",
    };
  }

  if (mode === "signin") {
    if (authMethod === "otp") {
      return {
        title: "Sign-in",
        subtitle: "Use your email to receive a secure one-time code.",
        stepLabel: "Email code",
        formTitle: "Check your inbox",
      };
    } else {
      return {
        title: "Sign-in",
        subtitle: "Enter your password to sign in to your account.",
        stepLabel: "Password Access",
        formTitle: "Welcome back",
      };
    }
  }

  if (authMethod === "otp") {
    return {
      title: "Sign-up",
      subtitle: "Create your account and verify your email with a 6-digit code.",
      stepLabel: "Email verification",
      formTitle: "It only takes a minute",
    };
  } else {
    return {
      title: "Sign-up",
      subtitle: "Create your account and choose a secure password.",
      stepLabel: "Password Creation",
      formTitle: "It only takes a minute",
    };
  }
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
  modeSummary: {
    title: string;
    subtitle: string;
    stepLabel: string;
    formTitle: string;
  };
  onBack: () => void;
  onModeChange: (nextMode: "signin" | "signup") => void;
  showBackButton: boolean;
  userType: AuthUserType;
  otpStep: OtpStep;
  maskedDestination: string | null;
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
  otpStep,
  maskedDestination,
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
        {otpStep === "identify" ? (
          <>
            <p className={styles.stepTag}>{modeSummary.stepLabel}</p>
            <h1 className={styles.pageTitle}>{modeSummary.title}</h1>
            <h2 className={styles.formTitle}>
              {modeSummary.formTitle}
            </h2>
            <p className={styles.formSubtext}>{modeSummary.subtitle}</p>
          </>
        ) : (
          <>
            <p className={styles.stepTag}>Verification</p>
            <h1 className={styles.pageTitle}>Verify your email</h1>
            <p className={styles.formSubtext}>
              We sent a 6-digit verification code to{" "}
              <strong>{maskedDestination}</strong>.
            </p>
          </>
        )}
      </div>

      {error ? (
        <div className={`${styles.statusCard} ${styles.errorCard}`}>
          {error}
        </div>
      ) : null}
      {info ? (
        <div className={`${styles.statusCard} ${styles.infoCard}`}>{info}</div>
      ) : null}

      {otpStep === "identify" ? (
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
  const [maskedDestination, setMaskedDestination] = useState<string | null>(
    null,
  );
  const [authSuccessToast, setAuthSuccessToast] = useState<string | null>(null);
  const [healieConsentAccepted, setHealieConsentAccepted] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const authSuccessRouteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [authMethod, setAuthMethod] = useState<"otp" | "password" | "forgot">("password");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const markTouched = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const markAllTouched = () => {
    setTouched({
      fullName: true,
      identifier: true,
      phoneNumber: true,
      otpCode: true,
      password: true,
    });
  };

  const isFullNameInvalid = touched.fullName && !fullName.trim();
  const isPasswordInvalid = touched.password && password.length < 6;

  const isPhoneNumberInvalid =
    touched.phoneNumber &&
    Boolean(phoneNumber.trim()) &&
    !normalizeOtpPhoneNumber(phoneNumber);

  const isOtpCodeInvalid =
    touched.otpCode && otpCode.trim().length !== OTP_CODE_LENGTH;

  const isIdentifierInvalid = useMemo(() => {
    if (!touched.identifier) return false;
    return !normalizeOtpEmail(identifier);
  }, [touched.identifier, identifier]);

  const modeSummary = useMemo(
    () => getModeSummary(mode, authMethod),
    [mode, authMethod],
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
    setMaskedDestination(null);
    setNormalizedIdentifier("");
    setError(null);
    setInfo(null);
    setTouched({});
    setAuthSuccessToast(null);
    setPassword("");
    setShowPassword(false);
  }, [mode, userType]);

  useEffect(() => {
    if (!authSuccessToast) {
      return;
    }

    const timeoutId = setTimeout(() => {
      setAuthSuccessToast(null);
    }, SUCCESS_TOAST_AUTO_DISMISS_MS);

    return () => clearTimeout(timeoutId);
  }, [authSuccessToast]);

  useEffect(() => {
    return () => {
      if (authSuccessRouteTimeoutRef.current) {
        clearTimeout(authSuccessRouteTimeoutRef.current);
      }
    };
  }, []);

  function getOptionalContactPayload() {
    return {
      phone_number: phoneNumber.trim() || null,
    };
  }

  function getNormalizedEmailOrThrow(): string {
    const normalizedEmail = normalizeOtpEmail(identifier);

    if (!normalizedEmail) {
      throw new Error("Please enter a valid email address.");
    }

    return normalizedEmail;
  }

  function validateAuthStart() {
    getNormalizedEmailOrThrow();

    if (mode === "signup" && !fullName.trim()) {
      throw new Error("Please add your full name before continuing.");
    }

    if (
      mode === "signup" &&
      phoneNumber.trim() &&
      !normalizeOtpPhoneNumber(phoneNumber)
    ) {
      throw new Error("Please enter a valid phone number or leave it blank.");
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
  }

  function updateOtpCodeFromDigits(nextDigits: string[]) {
    setOtpCode(nextDigits.join("").slice(0, OTP_CODE_LENGTH));
  }

  function getOtpDigits(): string[] {
    return Array.from({ length: OTP_CODE_LENGTH }, (_, index) => otpCode[index] ?? "");
  }

  function focusOtpBox(index: number) {
    otpInputRefs.current[index]?.focus();
    otpInputRefs.current[index]?.select();
  }

  function handleOtpBoxChange(index: number, value: string) {
    const digits = value.replace(/\D/g, "").slice(0, OTP_CODE_LENGTH);

    if (!digits) {
      const nextDigits = getOtpDigits();
      nextDigits[index] = "";
      updateOtpCodeFromDigits(nextDigits);
      return;
    }

    const nextDigits = getOtpDigits();

    digits.split("").forEach((digit, offset) => {
      const targetIndex = index + offset;

      if (targetIndex < OTP_CODE_LENGTH) {
        nextDigits[targetIndex] = digit;
      }
    });

    updateOtpCodeFromDigits(nextDigits);
    focusOtpBox(Math.min(index + digits.length, OTP_CODE_LENGTH - 1));
  }

  function handleOtpBoxPaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pastedDigits = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_CODE_LENGTH);

    if (!pastedDigits) {
      return;
    }

    event.preventDefault();
    handleOtpBoxChange(index, pastedDigits);
  }

  function handleOtpBoxKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Backspace") {
      return;
    }

    const nextDigits = getOtpDigits();

    if (nextDigits[index]) {
      nextDigits[index] = "";
      updateOtpCodeFromDigits(nextDigits);
      return;
    }

    if (index > 0) {
      nextDigits[index - 1] = "";
      updateOtpCodeFromDigits(nextDigits);
      focusOtpBox(index - 1);
    }
  }

  async function requestOtp() {
    validateAuthStart();

    const normalizedEmail = getNormalizedEmailOrThrow();

    const response = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: userType,
        mode,
        identifier: normalizedEmail,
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

    setNormalizedIdentifier(data.normalized_identifier);
    setMaskedDestination(data.masked_destination);

    if (data.otp_sent) {
      setOtpStep("verify");
      setTouched((prev) => ({ ...prev, otpCode: false }));
      if (otpStep === "verify") {
        setInfo("Verification code resent successfully!");
      } else {
        setInfo(null);
      }
      return;
    }

    setInfo("We couldn't send your email code. Please try again.");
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
      const normalizedCode = otpCode.trim();

      if (normalizedCode.length !== OTP_CODE_LENGTH) {
        throw new Error("Please enter the 6-digit verification code sent to your email.");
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
          code: normalizedCode,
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

      trackAuthenticationSuccess({
        method: "otp",
        mode,
      });
      setAuthSuccessToast("Code verified. Redirecting you now.");
      authSuccessRouteTimeoutRef.current = setTimeout(() => {
        router.replace(data.destination);
      }, AUTH_SUCCESS_ROUTE_DELAY_MS);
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
      await requestOtp();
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
      const normalizedEmail = getNormalizedEmailOrThrow();
      if (!password) {
        throw new Error("Please enter your password.");
      }

      if (mode === "signup") {
        if (!fullName.trim()) {
          throw new Error("Please add your full name before continuing.");
        }
        if (phoneNumber.trim() && !normalizeOtpPhoneNumber(phoneNumber)) {
          throw new Error("Please enter a valid phone number or leave it blank.");
        }
        if (userType === "healie" && !healieConsentAccepted) {
          throw new Error("Please accept the healie consent checkbox to create your account.");
        }
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters long.");
        }
      }

      const endpoint = mode === "signup" ? "/api/auth/password/signup" : "/api/auth/password/signin";

      const payload: Record<string, any> = {
        role: userType,
        email: normalizedEmail,
        password,
        next_path: resolvedNextPath,
      };

      if (mode === "signup") {
        payload.full_name = fullName.trim();
        payload.phone_number = phoneNumber.trim() || null;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || `Failed to ${mode === "signup" ? "sign up" : "sign in"}.`);
      }

      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });

      trackAuthenticationSuccess({
        method: "password",
        mode,
      });
      setAuthSuccessToast(mode === "signup" ? "Account created. Redirecting you now." : "Signed in. Redirecting you now.");
      authSuccessRouteTimeoutRef.current = setTimeout(() => {
        router.replace(data.destination);
      }, AUTH_SUCCESS_ROUTE_DELAY_MS);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : `Failed to ${mode === "signup" ? "sign up" : "sign in"}.`,
      );
    } finally {
      setPending(false);
    }
  }

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    markTouched("identifier");
    setPending(true);
    setError(null);
    setInfo(null);

    try {
      const normalizedEmail = getNormalizedEmailOrThrow();

      const response = await fetch("/api/auth/password/reset-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: userType,
          email: normalizedEmail,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to send reset link.");
      }

      setInfo("We sent a password reset link to your email address.");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to request password reset.",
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
    setOtpStep("identify");
    setOtpCode("");
    setMaskedDestination(null);
    setNormalizedIdentifier("");
    setError(null);
    setInfo(null);
  }

  function handleModeChange(nextMode: "signin" | "signup") {
    setMode(nextMode);
    setError(null);
    setInfo(null);
  }

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div>
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6">
          <PublicSiteHeader
            navLinks={publicHomepageNavLinks}
            currentPath="/auth?type=healie"
          />
        </div>

        <main className={styles.shell}>
          <div className={styles.layout}>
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
                    otpStep={otpStep}
                    maskedDestination={maskedDestination}
                  >
                    {/* Method selector removed for cleaner toggle links below the form actions */}

                    {otpStep === "identify" ? (
                      authMethod === "otp" ? (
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
                                      ? "Jane Doe"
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
                            <span className={styles.label}>Email address</span>
                            <div className={styles.inputShell}>
                              <span className={styles.inputIcon}>
                                <FieldIcon name="email" />
                              </span>
                              <input
                                className={`${styles.input} ${styles.inputWithIcon}`}
                                type="email"
                                autoComplete="email"
                                value={identifier}
                                onChange={(event) =>
                                  setIdentifier(event.target.value)
                                }
                                onBlur={() => markTouched("identifier")}
                                placeholder="you@example.com"
                                disabled={pending}
                                required
                                aria-invalid={isIdentifierInvalid ? "true" : "false"}
                                aria-describedby={isIdentifierInvalid ? "identifier-error" : undefined}
                              />
                            </div>
                            {isIdentifierInvalid && (
                              <div className={styles.errorMsg} id="identifier-error" role="alert">
                                <span aria-hidden="true">!</span> Please enter a valid email address.
                              </div>
                            )}
                          </label>

                          {mode === "signup" ? (
                            <label className={styles.field}>
                              <span className={styles.label}>Phone number (optional)</span>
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
                                  aria-invalid={isPhoneNumberInvalid ? "true" : "false"}
                                  aria-describedby={isPhoneNumberInvalid ? "phoneNumber-error" : undefined}
                                />
                              </div>
                              {isPhoneNumberInvalid && (
                                <div className={styles.errorMsg} id="phoneNumber-error" role="alert">
                                  <span aria-hidden="true">!</span> Please enter a valid phone number or leave it blank.
                                </div>
                              )}
                            </label>
                          ) : null}

                          <p className={styles.formSubtext}>
                            We&apos;ll send a 6-digit verification code to your email.
                          </p>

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

                          <div className={styles.actions}>
                            <button
                              className={styles.primaryButton}
                              type="submit"
                              disabled={pending}
                            >
                              <span className={styles.buttonContent}>
                                {pending ? <LoadingSpinner /> : null}
                                <span>
                                  {pending ? "Sending code..." : "Send code"}
                                </span>
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            className={styles.secondaryLink}
                            onClick={() => setAuthMethod("password")}
                            disabled={pending}
                          >
                            {mode === "signup" ? "Sign up with password instead" : "Sign in with password instead"}
                          </button>
                        </form>
                      ) : authMethod === "password" ? (
                        <form className={styles.form} onSubmit={handlePasswordSubmit}>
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
                                      ? "Jane Doe"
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
                            <span className={styles.label}>Email address</span>
                            <div className={styles.inputShell}>
                              <span className={styles.inputIcon}>
                                <FieldIcon name="email" />
                              </span>
                              <input
                                className={`${styles.input} ${styles.inputWithIcon}`}
                                type="email"
                                autoComplete="username"
                                value={identifier}
                                onChange={(event) =>
                                  setIdentifier(event.target.value)
                                }
                                onBlur={() => markTouched("identifier")}
                                placeholder="you@example.com"
                                disabled={pending}
                                required
                                aria-invalid={isIdentifierInvalid ? "true" : "false"}
                                aria-describedby={isIdentifierInvalid ? "identifier-error" : undefined}
                              />
                            </div>
                            {isIdentifierInvalid && (
                              <div className={styles.errorMsg} id="identifier-error" role="alert">
                                <span aria-hidden="true">!</span> Please enter a valid email address.
                              </div>
                            )}
                          </label>

                          <label className={styles.field}>
                            <span className={styles.label}>Password</span>
                            <div className={styles.inputShell} style={{ position: "relative" }}>
                              <span className={styles.inputIcon}>
                                <FieldIcon name="lock" />
                              </span>
                              <input
                                className={`${styles.input} ${styles.inputWithIcon}`}
                                type={showPassword ? "text" : "password"}
                                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                                value={password}
                                onChange={(event) =>
                                  setPassword(event.target.value)
                                }
                                onBlur={() => markTouched("password")}
                                placeholder={mode === "signup" ? "Choose a strong password" : "Enter your password"}
                                disabled={pending}
                                required
                                aria-invalid={isPasswordInvalid ? "true" : "false"}
                                aria-describedby={isPasswordInvalid ? "password-error" : undefined}
                              />
                              <button
                                type="button"
                                className={styles.passwordToggle}
                                onClick={() => setShowPassword((currentValue) => !currentValue)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                disabled={pending}
                                style={{
                                  position: "absolute",
                                  right: "12px",
                                  top: "50%",
                                  transform: "translateY(-50%)",
                                  background: "transparent",
                                  border: "none",
                                  color: "var(--color-text-secondary, #64748b)",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  padding: 0,
                                }}
                              >
                                <EyeIcon open={showPassword} />
                              </button>
                            </div>
                            {isPasswordInvalid && (
                              <div className={styles.errorMsg} id="password-error" role="alert">
                                <span aria-hidden="true">!</span> Password must be at least 6 characters.
                              </div>
                            )}
                          </label>

                          {mode === "signin" ? (
                            <button
                              type="button"
                              className={styles.secondaryLink}
                              onClick={() => setAuthMethod("forgot")}
                              style={{ marginTop: "6px", display: "inline-block" }}
                              disabled={pending}
                            >
                              Forgot password?
                            </button>
                          ) : null}

                          {mode === "signup" ? (
                            <label className={styles.field}>
                              <span className={styles.label}>Phone number (optional)</span>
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
                                  aria-invalid={isPhoneNumberInvalid ? "true" : "false"}
                                  aria-describedby={isPhoneNumberInvalid ? "phoneNumber-error" : undefined}
                                />
                              </div>
                              {isPhoneNumberInvalid && (
                                <div className={styles.errorMsg} id="phoneNumber-error" role="alert">
                                  <span aria-hidden="true">!</span> Please enter a valid phone number or leave it blank.
                                </div>
                              )}
                            </label>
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

                          {authSuccessToast ? (
                            <div
                              className={styles.authSuccessToast}
                              role="status"
                              aria-live="polite"
                              style={{ marginTop: "1rem" }}
                            >
                              <span className={styles.authSuccessToastIcon} aria-hidden="true">
                                <svg viewBox="0 0 20 20" focusable="false">
                                  <path
                                    d="m5 10.2 3.1 3.1L15.2 6"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2.2"
                                  />
                                </svg>
                              </span>
                              <span>{authSuccessToast}</span>
                            </div>
                          ) : null}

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
                                    ? "Sign-up with password"
                                    : "Sign-in with password"}
                                </span>
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            className={styles.secondaryLink}
                            onClick={() => setAuthMethod("otp")}
                            disabled={pending}
                          >
                            {mode === "signup" ? "Sign up with OTP instead" : "Sign in with a secure code instead"}
                          </button>
                        </form>
                      ) : (
                        <form className={styles.form} onSubmit={handleResetSubmit}>
                          <label className={styles.field}>
                            <span className={styles.label}>Email address</span>
                            <div className={styles.inputShell}>
                              <span className={styles.inputIcon}>
                                <FieldIcon name="email" />
                              </span>
                              <input
                                className={`${styles.input} ${styles.inputWithIcon}`}
                                type="email"
                                autoComplete="username"
                                value={identifier}
                                onChange={(event) =>
                                  setIdentifier(event.target.value)
                                }
                                onBlur={() => markTouched("identifier")}
                                placeholder="you@example.com"
                                disabled={pending}
                                required
                                aria-invalid={isIdentifierInvalid ? "true" : "false"}
                                aria-describedby={isIdentifierInvalid ? "identifier-error" : undefined}
                              />
                            </div>
                            {isIdentifierInvalid && (
                              <div className={styles.errorMsg} id="identifier-error" role="alert">
                                <span aria-hidden="true">!</span> Please enter a valid email address.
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
                                <span>{pending ? "Sending link..." : "Send reset link"}</span>
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            className={styles.secondaryLink}
                            onClick={() => setAuthMethod("password")}
                            disabled={pending}
                          >
                            Back to Sign-in
                          </button>
                        </form>
                      )
                    ) : (
                      <form className={styles.form} onSubmit={handleOtpVerify}>
                      <label className={styles.field}>
                        <span className={styles.label}>
                          Enter your verification code
                        </span>
                        <div className={styles.otpBoxRow}>
                          {getOtpDigits().map((digit, index) => (
                            <input
                              key={index}
                              ref={(element) => {
                                otpInputRefs.current[index] = element;
                              }}
                              className={styles.otpBox}
                              type="text"
                              inputMode="numeric"
                              autoComplete={index === 0 ? "one-time-code" : "off"}
                              value={digit}
                              onChange={(event) =>
                                handleOtpBoxChange(index, event.target.value)
                              }
                              onPaste={(event) => handleOtpBoxPaste(index, event)}
                              onKeyDown={(event) =>
                                handleOtpBoxKeyDown(index, event)
                              }
                              onBlur={() => markTouched("otpCode")}
                              disabled={pending}
                              required
                              pattern="[0-9]"
                              aria-label={`Digit ${index + 1} of 6`}
                              aria-invalid={isOtpCodeInvalid ? "true" : "false"}
                              aria-describedby={isOtpCodeInvalid ? "otpCode-error" : undefined}
                              maxLength={1}
                            />
                          ))}
                        </div>
                        {isOtpCodeInvalid && (
                          <div className={styles.errorMsg} id="otpCode-error" role="alert">
                            <span aria-hidden="true">!</span> Verification code must be exactly 6 digits.
                          </div>
                        )}
                      </label>

                      {authSuccessToast ? (
                        <div
                          className={styles.authSuccessToast}
                          role="status"
                          aria-live="polite"
                        >
                          <span className={styles.authSuccessToastIcon} aria-hidden="true">
                            <svg viewBox="0 0 20 20" focusable="false">
                              <path
                                d="m5 10.2 3.1 3.1L15.2 6"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2.2"
                              />
                            </svg>
                          </span>
                          <span>{authSuccessToast}</span>
                        </div>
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
                        className={styles.secondaryLink}
                        onClick={() => {
                          void handleResendCode();
                        }}
                        disabled={pending}
                      >
                        Resend code
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryLink}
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
      </div>
      <MinimalFooter />
    </div>
  );
}
