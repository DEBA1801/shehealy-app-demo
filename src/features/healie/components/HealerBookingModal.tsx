'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Calendar, Clock } from 'lucide-react';

import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import { supabase } from '@/lib/supabase';
import { getCustomerSafeErrorMessage } from '@/src/shared/lib/customerSafeErrors';
import type { HealerRecord } from '@/src/shared/lib/healers';
import type { AppointmentDetail, AppointmentRecord } from '@/src/shared/lib/appointments';
import {
  trackAppointmentBooked,
  trackCheckoutStarted,
} from '@/src/shared/lib/analytics';
import {
  clearClientSessionCache,
  clientAuthedFetchJson,
  getClientAccessToken,
} from '@/src/shared/lib/clientSession';
import { normalizeOtpEmail, normalizeOtpPhoneNumber, type AuthOtpMode } from '@/src/shared/lib/authOtp';
import {
  AGE_BAND_OPTIONS,
  DISCUSSION_TOPIC_OPTIONS,
  THERAPY_BEFORE_OPTIONS,
  THERAPY_FOR_OPTIONS,
  buildBookingIntakeNote,
  formatBookingIntakeValue,
  getBookingIntakeValidationErrors,
  type BookingAgeBand,
  type BookingDiscussionTopic,
  type BookingIntake,
  type BookingPersonalSnapshot,
  type BookingTherapyBefore,
  type BookingTherapyFor,
} from '../lib/healerBookingFlow';
import type {
  HealieDashboardAppointment,
  HealiePaginatedCollection,
} from '../lib/healiePortal';
import {
  buildHealieConsultationPreview,
  cacheHealieConsultationPreview,
} from '../lib/consultationPreviewCache';
import styles from './HealerBookingModal.module.css';

const OTP_CODE_LENGTH = 6;

type HealerBookingModalProps = {
  healer: HealerRecord;
  initialSelectedSlotId?: string;
  onClose?: () => void;
  isPortal?: boolean;
  isFullPage?: boolean;
};

type AuthMode = 'signin' | 'signup';
type OtpStep = 'identify' | 'verify';

type MeApiResponse =
  | {
      authenticated: true;
      profile_complete: boolean;
      user?: {
        id: string;
        email: string | null;
        full_name: string | null;
      };
      profile?: {
        consent_to_ai: boolean;
        consent_to_data_processing: boolean;
      } | null;
      consultation_profile?: {
        phone_number: string | null;
      } | null;
    }
  | {
      authenticated: false;
      error: string;
    };

type OtpRequestResponse =
  | {
      success: true;
      otp_sent: boolean;
      masked_destination: string;
      normalized_identifier: string;
      mode?: AuthOtpMode;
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

type RazorpayCheckoutConfig = {
  provider: 'razorpay';
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  notes: Record<string, string>;
  timeout: number;
};

type RazorpayCheckoutSuccessResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayCheckoutFailureResponse = {
  error?: {
    description?: string;
  };
};

type RazorpayCheckoutOptions = RazorpayCheckoutConfig & {
  key: string;
  order_id: string;
  handler: (response: RazorpayCheckoutSuccessResponse) => void;
  modal: {
    ondismiss: () => void;
    confirm_close: boolean;
  };
  retry: {
    enabled: boolean;
  };
};

type RazorpayInstance = {
  open: () => void;
  on: (
    event: 'payment.failed',
    callback: (response: RazorpayCheckoutFailureResponse) => void
  ) => void;
};

type CreateAppointmentApiResponse =
  | {
      appointment: AppointmentRecord;
      payment: {
        checkout: RazorpayCheckoutConfig;
        expires_at: string;
      } | null;
    }
  | {
      error: string;
      validation_errors?: string[];
    };

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

let razorpayScriptPromise: Promise<void> | null = null;

function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout can only run in the browser.'));
  }

  if (window.Razorpay) {
    return Promise.resolve();
  }

  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Razorpay checkout.'));
      document.body.appendChild(script);
    });
  }

  return razorpayScriptPromise;
}

function getLocalDateKey(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 10);
}

function getOrdinalSuffix(day: number): string {
  if (day > 3 && day < 21) return 'th';
  switch (day % 10) {
    case 1:  return 'st';
    case 2:  return 'nd';
    case 3:  return 'rd';
    default: return 'th';
  }
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const day = date.getDate();
  const month = date.toLocaleDateString('en-US', { month: 'long' });
  const year = date.getFullYear();
  return `${day}${getOrdinalSuffix(day)} ${month} ${year}`;
}

function formatDateOptionLabel(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatTimeRangeLabel(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Time unavailable';
  }

  const formatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

function formatLongDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatCurrencyAmount(amount: number | null | undefined, currency?: string | null): string {
  const normalizedAmount = amount ?? 0;
  const normalizedCurrency = currency?.trim() || 'INR';

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: normalizedCurrency,
      maximumFractionDigits: 0,
    }).format(normalizedAmount);
  } catch {
    return `${normalizedCurrency} ${normalizedAmount}`;
  }
}

function formatModeLabel(mode: HealerRecord['consultationModes'][number]): string {
  switch (mode) {
    case 'voice':
      return 'Voice';
    case 'video':
      return 'Video';
    case 'chat':
      return 'Chat';
    case 'in_person':
      return 'In person';
    default:
      return mode;
  }
}

function getOtpDigits(code: string): string[] {
  return Array.from({ length: OTP_CODE_LENGTH }, (_, index) => code[index] ?? '');
}

async function prefetchHealieConsultationDetail(params: {
  appointmentId: string;
  accessToken: string;
}): Promise<void> {
  try {
    const response = await fetch(
      `/api/healie/appointments/${encodeURIComponent(params.appointmentId)}`,
      {
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
        },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      return;
    }

    const detail = (await response.json()) as AppointmentDetail;
    cacheHealieConsultationPreview(detail);
  } catch {
    // Navigation still works without the warm detail cache.
  }
}

export default function HealerBookingModal({
  healer,
  initialSelectedSlotId,
  onClose,
  isPortal = true,
  isFullPage = false,
}: HealerBookingModalProps) {
  const router = useRouter();
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [otpStep, setOtpStep] = useState<OtpStep>('identify');
  const [otpPending, setOtpPending] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [maskedDestination, setMaskedDestination] = useState<string | null>(null);
  const [normalizedIdentifier, setNormalizedIdentifier] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [profileEnsuring, setProfileEnsuring] = useState(false);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);

  const [therapyFor, setTherapyFor] = useState<BookingTherapyFor | ''>('');
  const [therapyBefore, setTherapyBefore] = useState<BookingTherapyBefore | ''>('');
  const [discussionTopics, setDiscussionTopics] = useState<BookingDiscussionTopic[]>([]);
  const [ageBand, setAgeBand] = useState<BookingAgeBand | ''>('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [consentToAi, setConsentToAi] = useState(false);
  const [consentToDataProcessing, setConsentToDataProcessing] = useState(false);

  const [slotFilter, setSlotFilter] = useState<'next' | 'all'>('next');

  const [appointments, setAppointments] = useState<HealieDashboardAppointment[]>([]);
  const [appointmentsLoaded, setAppointmentsLoaded] = useState(false);
  const initialSlotId =
    healer.slots.some((slot) => slot.id === initialSelectedSlotId)
      ? initialSelectedSlotId ?? ''
      : '';
  const [selectedSlotId, setSelectedSlotId] = useState(initialSlotId);
  const [selectedDateKey, setSelectedDateKey] = useState(
    initialSlotId
      ? getLocalDateKey(
          healer.slots.find((slot) => slot.id === initialSlotId)?.startsAt ?? ''
        )
      : ''
  );
  const [couponCode, setCouponCode] = useState('');
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponPreview, setCouponPreview] = useState<
    | {
        valid: true;
        couponCode: string;
        discountAmount: number;
        finalAmount: number;
        baseAmount: number;
        currency: string;
      }
    | {
        valid: false;
        error: string;
      }
    | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentWindowOpen, setPaymentWindowOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasOpenSlots = healer.slots.length > 0;
  const isPaidConsultation = Boolean(healer.feeAmount && healer.feeAmount > 0);

  const bookingIntake = useMemo<BookingIntake | null>(() => {
    if (!therapyFor || !therapyBefore || !ageBand || discussionTopics.length === 0) {
      return null;
    }

    return {
      therapy_for: therapyFor,
      therapy_before: therapyBefore,
      discussion_topics: discussionTopics,
      age_band: ageBand,
    };
  }, [ageBand, discussionTopics, therapyBefore, therapyFor]);

  const personalSnapshot = useMemo<BookingPersonalSnapshot | null>(() => {
    const normalizedEmail = normalizeOtpEmail(email);
    const normalizedPhone = normalizeOtpPhoneNumber(phoneNumber);
    const normalizedName = fullName.trim();

    if (
      !normalizedName ||
      !normalizedEmail ||
      !normalizedPhone ||
      !consentToAi ||
      !consentToDataProcessing
    ) {
      return null;
    }

    return {
      full_name: normalizedName,
      email: normalizedEmail,
      phone_number: normalizedPhone,
      consent_to_ai: true,
      consent_to_data_processing: true,
    };
  }, [consentToAi, consentToDataProcessing, email, fullName, phoneNumber]);

  const intakeErrors = useMemo(
    () =>
      getBookingIntakeValidationErrors({
        therapy_for: therapyFor,
        therapy_before: therapyBefore,
        discussion_topics: discussionTopics,
        age_band: ageBand,
      }),
    [ageBand, discussionTopics, therapyBefore, therapyFor]
  );

  const slotGroups = useMemo(() => {
    const grouped = new Map<
      string,
      {
        key: string;
        label: string;
        slots: HealerRecord['slots'];
      }
    >();

    for (const slot of healer.slots) {
      const key = getLocalDateKey(slot.startsAt);
      const existing = grouped.get(key);

      if (existing) {
        existing.slots.push(slot);
        continue;
      }

      grouped.set(key, {
        key,
        label: formatDateOptionLabel(slot.startsAt),
        slots: [slot],
      });
    }

    return [...grouped.values()];
  }, [healer.slots]);

  const selectedGroup = slotGroups.find((group) => group.key === selectedDateKey) ?? null;
  const selectedDateSlots = selectedGroup?.slots ?? [];
  const selectedSlot = healer.slots.find((slot) => slot.id === selectedSlotId) ?? null;
  const bookedSlotIds = useMemo(
    () =>
      new Set(
        appointments
          .filter(
            (appointment) =>
              appointment.healer_user_id === healer.userId &&
              (appointment.status === 'payment_pending' ||
                appointment.status === 'requested' ||
                appointment.status === 'confirmed')
          )
          .map((appointment) => appointment.slot_id)
          .filter((slotId): slotId is string => Boolean(slotId))
      ),
    [appointments, healer.userId]
  );

  const filteredGroups = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const eightDaysFromNow = new Date(today);
    eightDaysFromNow.setDate(today.getDate() + 8);

    return slotGroups.filter((group) => {
      const hasUnbookedSlots = group.slots.some((s) => !bookedSlotIds.has(s.id));
      if (!hasUnbookedSlots) return false;

      if (slotFilter === 'next') {
        const groupDate = new Date(group.key);
        return groupDate >= today && groupDate <= eightDaysFromNow;
      }
      return true;
    });
  }, [slotGroups, slotFilter, bookedSlotIds]);

  const baseFee = healer.feeAmount ?? 0;
  const totalAmount = couponPreview?.valid ? couponPreview.finalAmount : baseFee;
  const totalCurrency = couponPreview?.valid ? couponPreview.currency : healer.feeCurrency ?? 'INR';

  useEffect(() => {
    let active = true;

    async function fetchMe() {
      try {
        const accessToken = await getClientAccessToken();
        const headers: Record<string, string> = {};
        if (accessToken) {
          headers['Authorization'] = `Bearer ${accessToken}`;
        }

        const response = await fetch('/api/healie/me?view=full', {
          cache: 'no-store',
          headers,
        });
        const data = (await response.json()) as MeApiResponse;

        if (!active) {
          return;
        }

        if (data.authenticated) {
          setSessionUserId(data.user?.id ?? null);
          setEmail(data.user?.email ?? '');
          setFullName(data.user?.full_name ?? '');
          setPhoneNumber(data.consultation_profile?.phone_number ?? '');
          setConsentToAi(data.profile?.consent_to_ai ?? false);
          setConsentToDataProcessing(data.profile?.consent_to_data_processing ?? false);
          setEmailVerified(Boolean(data.user?.email));
          setAuthMode('signin');
        }
      } catch {
        if (active) {
          setSessionUserId(null);
        }
      } finally {
        if (active) {
          setLoadingSession(false);
        }
      }
    }

    void fetchMe();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timerId = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [countdown]);

  useEffect(() => {
    if (!emailVerified) {
      return;
    }

    let active = true;

    async function loadAppointments() {
      try {
        const data: HealiePaginatedCollection<HealieDashboardAppointment> =
          await clientAuthedFetchJson('/api/healie/appointments?bucket=upcoming&limit=50', {
            defaultErrorMessage: "We couldn't load your existing appointments.",
          });

        if (active) {
          setAppointments(Array.isArray(data.items) ? data.items : []);
        }
      } catch {
        if (active) {
          setAppointments([]);
        }
      } finally {
        if (active) {
          setAppointmentsLoaded(true);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, [emailVerified]);

  useEffect(() => {
    if (!selectedGroup) {
      if (selectedDateKey && !slotGroups.some((group) => group.key === selectedDateKey)) {
        setSelectedDateKey('');
      }
      if (selectedSlotId) {
        setSelectedSlotId('');
      }
      return;
    }

    const slotStillVisible = selectedDateSlots.some((slot) => slot.id === selectedSlotId);

    if (!slotStillVisible) {
      setSelectedSlotId('');
    }
  }, [selectedDateKey, selectedDateSlots, selectedGroup, selectedSlotId, slotGroups]);

  useEffect(() => {
    setCouponPreview(null);
  }, [selectedSlotId]);

  function toggleDiscussionTopic(topic: BookingDiscussionTopic) {
    setDiscussionTopics((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic]
    );
  }

  function focusOtpBox(index: number) {
    otpInputRefs.current[index]?.focus();
    otpInputRefs.current[index]?.select();
  }

  function updateOtpCodeFromDigits(nextDigits: string[]) {
    setOtpCode(nextDigits.join('').slice(0, OTP_CODE_LENGTH));
  }

  function handleOtpBoxChange(index: number, value: string) {
    const digits = value.replace(/\D/g, '').slice(0, OTP_CODE_LENGTH);
    const nextDigits = getOtpDigits(otpCode);

    if (!digits) {
      nextDigits[index] = '';
      updateOtpCodeFromDigits(nextDigits);
      return;
    }

    digits.split('').forEach((digit, offset) => {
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
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, OTP_CODE_LENGTH);

    if (!pastedDigits) {
      return;
    }

    event.preventDefault();
    handleOtpBoxChange(index, pastedDigits);
  }

  function handleOtpBoxKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Backspace') {
      return;
    }

    const nextDigits = getOtpDigits(otpCode);

    if (nextDigits[index]) {
      nextDigits[index] = '';
      updateOtpCodeFromDigits(nextDigits);
      return;
    }

    if (index > 0) {
      nextDigits[index - 1] = '';
      updateOtpCodeFromDigits(nextDigits);
      focusOtpBox(index - 1);
    }
  }

  async function requestOtp() {
    const normalizedEmail = normalizeOtpEmail(email);

    if (!normalizedEmail) {
      throw new Error('Please enter a valid email address.');
    }

    if (!fullName.trim()) {
      throw new Error('Please enter your full name before requesting the code.');
    }

    const response = await fetch('/api/auth/otp/request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'healie',
        mode: 'auto',
        identifier: normalizedEmail,
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || null,
      }),
    });
    const data = (await response.json()) as OtpRequestResponse;

    if (!response.ok || 'error' in data) {
      throw new Error('error' in data ? data.error : 'Unable to send the verification code.');
    }

    if (data.mode) {
      setAuthMode(data.mode);
    }

    setEmail(normalizedEmail);
    setNormalizedIdentifier(data.normalized_identifier);
    setMaskedDestination(data.masked_destination);
    setOtpStep('verify');
    setCountdown(120);
    setInfo('Verification code sent to your email.');
  }

  async function handleRequestOtp() {
    setOtpPending(true);
    setError(null);
    setInfo(null);

    try {
      await requestOtp();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to send the verification code.'
      );
    } finally {
      setOtpPending(false);
    }
  }

  async function handleVerifyOtp() {
    setOtpPending(true);
    setError(null);
    setInfo(null);

    try {
      if (otpCode.trim().length !== OTP_CODE_LENGTH) {
        throw new Error('Please enter the 6-digit verification code sent to your email.');
      }

      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'healie',
          mode: authMode,
          identifier: normalizedIdentifier || email,
          code: otpCode.trim(),
          full_name: fullName.trim(),
          phone_number: phoneNumber.trim() || null,
        }),
      });
      const data = (await response.json()) as OtpVerifyResponse;

      if (!response.ok || 'error' in data) {
        throw new Error('error' in data ? data.error : 'Unable to verify the code.');
      }

      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      clearClientSessionCache();
      setEmailVerified(true);
      setInfo('Email verified. Choose a slot to continue.');

      // Re-fetch profile to prefill name/phone number
      try {
        const profileRes = await fetch('/api/healie/me?view=full', {
          headers: {
            Authorization: `Bearer ${data.access_token}`,
          },
        });
        if (profileRes.ok) {
          const profileData = (await profileRes.json()) as MeApiResponse;
          if (profileData.authenticated) {
            setSessionUserId(profileData.user?.id ?? null);
            if (profileData.user?.full_name) {
              setFullName(profileData.user.full_name);
            }
            if (profileData.consultation_profile?.phone_number) {
              setPhoneNumber(profileData.consultation_profile.phone_number);
            }
            if (profileData.profile?.consent_to_ai) {
              setConsentToAi(profileData.profile.consent_to_ai);
            }
            if (profileData.profile?.consent_to_data_processing) {
              setConsentToDataProcessing(profileData.profile.consent_to_data_processing);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching user profile after verification:', err);
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : 'Unable to verify the code.'
      );
    } finally {
      setOtpPending(false);
    }
  }

  async function ensureInlineProfile() {
    if (!personalSnapshot) {
      throw new Error('Please complete your personal details and consent.');
    }

    const accessToken = await getClientAccessToken({ forceRefresh: true });

    if (!accessToken) {
      throw new Error('Please verify your email before continuing.');
    }

    const response = await fetch('/api/healie/onboarding', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        full_name: personalSnapshot.full_name,
        consent_to_ai: personalSnapshot.consent_to_ai,
        consent_to_data_processing: personalSnapshot.consent_to_data_processing,
      }),
    });
    const data = (await response.json()) as { success?: true; error?: string };

    if (!response.ok || data.error) {
      throw new Error(data.error || 'Unable to save your account details.');
    }
  }

  async function handleStepOneNext() {
    setError(null);

    if (intakeErrors.length > 0) {
      setError(intakeErrors[0]);
      return;
    }

    setStep(2);
  }

  async function handleStepTwoNext() {
    setError(null);
    setInfo(null);

    if (!personalSnapshot) {
      setError('Please enter your name, verified email, phone number, and consent.');
      return;
    }

    if (!emailVerified) {
      setError('Please verify your email before continuing.');
      return;
    }

    if (!selectedSlotId || !selectedSlot) {
      setError('Please select an available slot.');
      return;
    }

    setProfileEnsuring(true);
    try {
      await ensureInlineProfile();
      setStep(3);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Unable to save your booking details.'
      );
    } finally {
      setProfileEnsuring(false);
    }
  }

  async function handleApplyCoupon() {
    setError(null);
    setInfo(null);

    if (!selectedSlotId || !couponCode.trim()) {
      setError('Please select an availability slot before applying a coupon.');
      return;
    }

    setCouponApplying(true);

    try {
      const accessToken = await getClientAccessToken({ forceRefresh: true });

      if (!accessToken) {
        throw new Error('Please verify your email before applying a coupon.');
      }

      const response = await fetch('/api/healie/appointments/coupon-preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          healer_user_id: healer.userId,
          slot_id: selectedSlotId,
          coupon_code: couponCode.trim(),
        }),
      });
      const data = (await response.json()) as
        | {
            valid: true;
            couponCode: string;
            baseAmount: number;
            discountAmount: number;
            finalAmount: number;
            currency: string;
          }
        | { valid: false; error: string }
        | { error: string };

      if ('valid' in data) {
        setCouponPreview(data);

        if (data.valid) {
          setCouponCode(data.couponCode);
        }

        return;
      }

      throw new Error(data.error || 'Failed to preview the coupon.');
    } catch (caughtError) {
      setCouponPreview({
        valid: false,
        error:
          caughtError instanceof Error
            ? caughtError.message
            : 'Failed to preview the coupon.',
      });
    } finally {
      setCouponApplying(false);
    }
  }

  async function handleBook() {
    setError(null);
    setSuccessMessage(null);

    if (!bookingIntake || !personalSnapshot || !selectedSlotId || !selectedSlot) {
      setError('Please complete all booking details before paying.');
      return;
    }

    setSubmitting(true);

    try {
      const accessToken = await getClientAccessToken({ forceRefresh: true });

      if (!accessToken) {
        throw new Error('Please verify your email before booking.');
      }

      const response = await fetch('/api/healie/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          healer_user_id: healer.userId,
          slot_id: selectedSlotId,
          booking_notes: buildBookingIntakeNote(bookingIntake),
          booking_intake: bookingIntake,
          personal_snapshot: personalSnapshot,
          coupon_code: couponCode.trim()
            ? couponPreview?.valid
              ? couponPreview.couponCode
              : couponCode.trim()
            : null,
          healer_profile_path: `${isPortal ? '/healie/healers' : '/healers'}/${healer.id}?slot=${encodeURIComponent(selectedSlotId)}`,
        }),
      });
      const data = (await response.json()) as CreateAppointmentApiResponse;

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to create your appointment.'
        );
      }

      const consultationHref = `/healie/consultations/${data.appointment.id}`;
      cacheHealieConsultationPreview(
        buildHealieConsultationPreview({
          appointment: data.appointment,
          healer,
        })
      );
      router.prefetch(consultationHref);
      void prefetchHealieConsultationDetail({
        appointmentId: data.appointment.id,
        accessToken,
      });

      if (data.payment) {
        await loadRazorpayCheckoutScript();

        if (!window.Razorpay) {
          throw new Error('Razorpay checkout is not available.');
        }

        const checkout = data.payment.checkout;
        const checkoutValue = checkout.amount / 100;
        trackCheckoutStarted({
          checkoutType: 'appointment',
          transactionId: data.appointment.id,
          value: checkoutValue,
          currency: checkout.currency,
          itemName: 'Consultation booking',
        });
        const razorpay = new window.Razorpay({
          ...checkout,
          key: checkout.key_id,
          order_id: checkout.order_id,
          retry: {
            enabled: false,
          },
          modal: {
            confirm_close: true,
            ondismiss: () => {
              setSubmitting(false);
              setPaymentWindowOpen(false);
              setError(
                'Payment was not completed. This slot is held for 15 minutes and will reopen automatically if payment is not finished.'
              );
            },
          },
          handler: (paymentResponse) => {
            setPaymentWindowOpen(false);
            setSubmitting(true);
            void (async () => {
              try {
                const verifyResponse = await fetch(
                  `/api/healie/appointments/${encodeURIComponent(data.appointment.id)}/payment/verify`,
                  {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${accessToken}`,
                    },
                    body: JSON.stringify(paymentResponse),
                  }
                );
                const verifyData = (await verifyResponse.json()) as
                  | { success: true }
                  | { error: string };

                if (!verifyResponse.ok || 'error' in verifyData) {
                  throw new Error(
                    'error' in verifyData
                      ? verifyData.error
                      : 'Failed to verify your payment.'
                  );
                }

                cacheHealieConsultationPreview(
                  buildHealieConsultationPreview({
                    appointment: data.appointment,
                    healer,
                    status: 'requested',
                  })
                );
                trackAppointmentBooked({
                  appointmentId: data.appointment.id,
                  consultationMode: data.appointment.consultation_mode,
                  value: checkoutValue,
                  currency: checkout.currency,
                });
                setSuccessMessage('Payment verified. Opening your consultation...');
                router.push(`${consultationHref}?payment=success`);
              } catch (paymentError) {
                setError(
                  paymentError instanceof Error
                    ? paymentError.message
                    : 'Payment verification failed.'
                );
              } finally {
                setSubmitting(false);
              }
            })();
          },
        });

        razorpay.on('payment.failed', (failureResponse) => {
          setSubmitting(false);
          setPaymentWindowOpen(false);
          setError(
            failureResponse.error?.description ||
              'Payment failed. Please choose the slot again after it reopens.'
          );
        });

        razorpay.open();
        setSubmitting(false);
        setPaymentWindowOpen(true);
        return;
      }

      setAppointments((current) => [
        ...current,
        {
          id: data.appointment.id,
          slot_id: data.appointment.slot_id,
          healer_user_id: data.appointment.healer_user_id,
          healer_slug: data.appointment.healer_slug,
          healer_name: data.appointment.healer_name,
          healer_photo_url: data.appointment.healer_photo_url,
          healer_title: data.appointment.healer_title,
          consultation_mode: data.appointment.consultation_mode,
          starts_at: data.appointment.starts_at,
          booked_at: data.appointment.booked_at,
          updated_at: data.appointment.updated_at,
          status: data.appointment.status,
          cancelled_by_role: data.appointment.cancelled_by_role,
          healie_cancellation_requested_at:
            data.appointment.healie_cancellation_requested_at,
          booking_notes: data.appointment.booking_notes,
        },
      ]);
      trackAppointmentBooked({
        appointmentId: data.appointment.id,
        consultationMode: data.appointment.consultation_mode,
      });
      setSuccessMessage(
        data.appointment.status === 'confirmed'
          ? 'Appointment confirmed. Opening your consultation...'
          : 'Appointment requested. Opening your consultation...'
      );
      router.push(consultationHref);
    } catch (caughtError) {
      setError(
        getCustomerSafeErrorMessage(
          caughtError,
          'Something went wrong while booking your appointment.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingSession) {
    const loaderContent = (
      <div className={styles.loaderContainer}>
        <span className={styles.loader} />
        <p>Loading booking form...</p>
      </div>
    );

    if (isFullPage) {
      return (
        <div className={styles.wizardPageWrapper}>
          <div className={styles.wizardModal}>
            {loaderContent}
          </div>
        </div>
      );
    }

    return (
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.modal} onClick={(event) => event.stopPropagation()}>
          {onClose && (
            <button className={styles.closeButton} onClick={onClose} aria-label="Close modal">
              &times;
            </button>
          )}
          {loaderContent}
        </div>
      </div>
    );
  }

  const renderContent = () => (
    <div className={styles.modalScrollContent}>
      <div className={styles.modalHeader}>
        <p className={styles.kicker}>Book Appointment</p>
        <h2 className={styles.modalTitle}>Book session with {healer.name}</h2>
      </div>

          <ol className={styles.stepper} aria-label="Booking steps">
            {[
              [1, 'Basic Information'],
              [2, 'Personal Information'],
              [3, 'Preview'],
            ].map(([stepNumber, label]) => (
              <li
                key={stepNumber}
                className={`${styles.stepItem} ${
                  step >= Number(stepNumber) ? styles.stepItemActive : ''
                }`.trim()}
              >
                <span>{stepNumber}</span>
                <p>{label}</p>
              </li>
            ))}
          </ol>

          {error ? <div className={styles.formError}>{error}</div> : null}
          {info ? <div className={styles.infoCard}>{info}</div> : null}
          {successMessage ? <div className={styles.successCard}>{successMessage}</div> : null}

          {step === 1 ? (
            <section className={styles.wizardSection}>
              <div className={styles.questionGroup}>
                <h3>Who is this therapy for?</h3>
                <div className={styles.choiceGrid}>
                  {THERAPY_FOR_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`${styles.choiceButton} ${
                        therapyFor === option.value ? styles.choiceButtonActive : ''
                      }`.trim()}
                      onClick={() => setTherapyFor(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.questionGroup}>
                <h3>Have you ever taken therapy before?</h3>
                <div className={styles.choiceGridCompact}>
                  {THERAPY_BEFORE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`${styles.choiceButton} ${
                        therapyBefore === option.value ? styles.choiceButtonActive : ''
                      }`.trim()}
                      onClick={() => setTherapyBefore(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.questionGroup}>
                <h3>What do you want to discuss about?</h3>
                <div className={styles.choiceGrid}>
                  {DISCUSSION_TOPIC_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`${styles.choiceButton} ${
                        discussionTopics.includes(option.value)
                          ? styles.choiceButtonActive
                          : ''
                      }`.trim()}
                      onClick={() => toggleDiscussionTopic(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.questionGroup}>
                <h3>How old are you?</h3>
                <div className={styles.choiceGridCompact}>
                  {AGE_BAND_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`${styles.choiceButton} ${
                        ageBand === option.value ? styles.choiceButtonActive : ''
                      }`.trim()}
                      onClick={() => setAgeBand(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.actions}>
                {isFullPage ? (
                  <Link href={isPortal ? `/healie/healers/${healer.id}` : `/healers/${healer.id}`} className={styles.secondaryButton}>
                    Back to Profile
                  </Link>
                ) : null}
                <button className={styles.primaryButton} type="button" onClick={() => void handleStepOneNext()}>
                  Continue
                </button>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className={styles.wizardSection}>
              <div className={styles.twoColumn}>
                <div className={styles.panel}>
                  <h3>Personal Details</h3>
                  <div className={styles.form}>
                    <label className={styles.formField}>
                      <span>Name *</span>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="Enter your full name"
                        disabled={submitting || profileEnsuring}
                      />
                    </label>

                    {otpStep === 'verify' && !emailVerified ? (
                      <div className={styles.formField}>
                        <div className={styles.fieldLabelRow}>
                          <span>Enter OTP</span>
                          <button
                            type="button"
                            className={styles.changeEmailLink}
                            onClick={() => {
                              setOtpStep('identify');
                              setOtpCode('');
                            }}
                          >
                            Change email
                          </button>
                        </div>
                        <div className={styles.inputWithAction}>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otpCode}
                            onChange={(event) => {
                              const val = event.target.value.replace(/\D/g, '').slice(0, 6);
                              setOtpCode(val);
                            }}
                            placeholder="Enter 6-digit OTP"
                            disabled={otpPending}
                          />
                          <button
                            type="button"
                            className={styles.inlineVerifyButton}
                            onClick={() => void handleVerifyOtp()}
                            disabled={otpPending || otpCode.length !== 6}
                          >
                            {otpPending ? 'Verifying...' : 'Verify'}
                          </button>
                        </div>
                        <div className={styles.otpHelperRow}>
                          <span className={styles.otpSentTo}>
                            Sent to {maskedDestination || email}
                          </span>
                          {countdown > 0 ? (
                            <span className={styles.countdownText}>
                              Resend in {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={styles.resendLinkButton}
                              onClick={() => void handleRequestOtp()}
                              disabled={otpPending}
                            >
                              Resend OTP
                            </button>
                          )}
                        </div>
                      </div>
                     ) : (
                      <label className={styles.formField}>
                        <span>Email *</span>
                        <div className={styles.inputWithAction}>
                          <input
                            type="email"
                            value={email}
                            onChange={(event) => {
                              setEmail(event.target.value);
                              setEmailVerified(false);
                              setOtpStep('identify');
                              setOtpCode('');
                            }}
                            placeholder="Enter your email"
                            disabled={emailVerified || submitting || profileEnsuring}
                            className={emailVerified ? styles.verifiedInput : ''}
                          />
                          {emailVerified ? (
                            <span className={styles.verifiedTick}>
                              <CheckCircle2 size={18} className={styles.tickIcon} />
                            </span>
                          ) : (
                            normalizeOtpEmail(email) && otpStep === 'identify' && (
                              <button
                                type="button"
                                className={styles.inlineVerifyButton}
                                onClick={() => void handleRequestOtp()}
                                disabled={otpPending}
                              >
                                {otpPending ? 'Sending...' : 'Verify'}
                              </button>
                            )
                          )}
                        </div>
                      </label>
                    )}

                    <label className={styles.formField}>
                      <span>Phone Number *</span>
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(event) => setPhoneNumber(event.target.value)}
                        placeholder="Enter your phone number"
                        disabled={submitting || profileEnsuring}
                      />
                    </label>



                    <label className={styles.checkboxRow} style={{ marginTop: '16px' }}>
                      <input
                        type="checkbox"
                        checked={consentToAi}
                        onChange={(event) => setConsentToAi(event.target.checked)}
                      />
                      <span>I agree to SheHealy AI consent guidelines *</span>
                    </label>
                    <label className={styles.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={consentToDataProcessing}
                        onChange={(event) =>
                          setConsentToDataProcessing(event.target.checked)
                        }
                      />
                      <span>I agree to the data processing policy *</span>
                    </label>
                  </div>
                </div>

                <div className={styles.panel}>
                  <h3>{sessionUserId ? 'Preview your slot' : 'Choose your Slot'}</h3>
                  {hasOpenSlots ? (
                    <div className={styles.slotSection}>
                      <div className={styles.slotToggleRow}>
                        <button
                          type="button"
                          className={`${styles.slotToggleTab} ${slotFilter === 'next' ? styles.slotToggleTabActive : ''}`}
                          onClick={() => setSlotFilter('next')}
                        >
                          Next Slots
                        </button>
                        <button
                          type="button"
                          className={`${styles.slotToggleTab} ${slotFilter === 'all' ? styles.slotToggleTabActive : ''}`}
                          onClick={() => setSlotFilter('all')}
                        >
                          All Slots
                        </button>
                      </div>

                      {selectedGroup ? (
                        <>
                          <div className={styles.stepHeader} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <p className={styles.groupLabel} style={{ margin: 0, fontWeight: 600 }}>{selectedGroup.label}</p>
                            <button
                              className={styles.textButton}
                              type="button"
                              onClick={() => {
                                setSelectedDateKey('');
                                setSelectedSlotId('');
                              }}
                              style={{
                                border: 0,
                                background: 'transparent',
                                color: 'var(--color-shehealy-lilac-500, #8b5cf6)',
                                cursor: 'pointer',
                                fontSize: '0.82rem',
                                fontWeight: 500
                              }}
                            >
                              Back to dates
                            </button>
                          </div>
                          <div className={styles.directSlotGrid}>
                            {selectedDateSlots.map((slot) => {
                              const isBooked = bookedSlotIds.has(slot.id);
                              const isSelected = selectedSlotId === slot.id;

                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  className={`${styles.directSlotCard} ${
                                    isSelected ? styles.directSlotCardActive : ''
                                  }`}
                                  onClick={() => setSelectedSlotId(slot.id)}
                                  disabled={isBooked}
                                >
                                  <div className={styles.directSlotRowTime}>
                                    <Clock size={13} />
                                    <span>{formatTimeRangeLabel(slot.startsAt, slot.endsAt)}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <>
                          {filteredGroups.length > 0 ? (
                            <div className={styles.directSlotGrid}>
                              {filteredGroups.map((group) => {
                                const availableCount = group.slots.filter(
                                  (slot) => !bookedSlotIds.has(slot.id)
                                ).length;

                                return (
                                  <button
                                    key={group.key}
                                    type="button"
                                    className={styles.directSlotCard}
                                    onClick={() => setSelectedDateKey(group.key)}
                                  >
                                    <div className={styles.directSlotRowDate} style={{ fontWeight: 600, color: 'var(--color-shehealy-ink, #0f172a)' }}>
                                      <Calendar size={13} />
                                      <span>{formatDateLabel(group.key)}</span>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                                      {availableCount} slot{availableCount === 1 ? '' : 's'} available
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className={styles.noticeCardDashed}>
                              {slotFilter === 'next'
                                ? "No slots available in the next 8 days. Click 'All Slots' to view later dates."
                                : "This healer doesn't have any open slots right now."}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    <div className={styles.noticeCard}>
                      This healer does not have an open slot right now.
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.actions}>
                <button className={styles.secondaryButton} type="button" onClick={() => setStep(1)}>
                  Back
                </button>
                <button
                  className={styles.primaryButton}
                  type="button"
                  onClick={() => void handleStepTwoNext()}
                  disabled={profileEnsuring || !appointmentsLoaded && emailVerified}
                >
                  {profileEnsuring ? 'Saving...' : 'Preview Booking'}
                </button>
              </div>
            </section>
          ) : null}

          {step === 3 && bookingIntake && personalSnapshot && selectedSlot ? (
            <section className={styles.wizardSection}>
              {/* Top row: doctor info in full width container */}
              <div className={styles.fullWidthHealerCard}>
                <div className={styles.healerInfoRow}>
                  <ProfilePhoto
                    src={healer.photoUrl}
                    alt={`${healer.name} profile photo`}
                    size="lg"
                    className={styles.healerPhoto}
                  />
                  <div className={styles.healerDetails}>
                    <h4 className={styles.healerCardName}>{healer.name}</h4>
                    <p className={styles.healerCardTitle}>
                      {healer.title || healer.specialization || healer.expertise}
                    </p>
                    <p className={styles.healerCardMeta}>
                      {healer.experienceYears < 1 ? "Fresher" : `${healer.experienceYears} years of experience`} • {healer.languages.map((l: any) => typeof l === 'string' ? l : l.label || '').join(', ')}
                    </p>
                  </div>
                </div>
                <div className={styles.healerSlotRowFull}>
                  <div>
                    <strong>Session Date:</strong>
                    <span>{formatLongDate(selectedSlot.startsAt)}</span>
                  </div>
                  <div>
                    <strong>Time Slot:</strong>
                    <span>{formatTimeRangeLabel(selectedSlot.startsAt, selectedSlot.endsAt)}</span>
                  </div>
                </div>
              </div>

              {/* Middle row: divided in a 2-column layout */}
              <div className={styles.previewColumnsGrid}>
                <div className={styles.panel}>
                  <h3>General Details</h3>
                  <dl className={styles.detailList}>
                    <div>
                      <dt>Therapy for</dt>
                      <dd>{formatBookingIntakeValue('therapy_for', bookingIntake.therapy_for)}</dd>
                    </div>
                    <div>
                      <dt>Taken therapy before</dt>
                      <dd>{formatBookingIntakeValue('therapy_before', bookingIntake.therapy_before)}</dd>
                    </div>
                    <div>
                      <dt>Topics</dt>
                      <dd>{formatBookingIntakeValue('discussion_topics', bookingIntake.discussion_topics)}</dd>
                    </div>
                    <div>
                      <dt>Age range</dt>
                      <dd>{formatBookingIntakeValue('age_band', bookingIntake.age_band)}</dd>
                    </div>
                  </dl>
                </div>

                <div className={styles.panel}>
                  <h3>Account Details</h3>
                  <dl className={styles.detailList}>
                    <div>
                      <dt>Name</dt>
                      <dd>{personalSnapshot.full_name}</dd>
                    </div>
                    <div>
                      <dt>Email Address</dt>
                      <dd>{personalSnapshot.email}</dd>
                    </div>
                    <div>
                      <dt>Phone Number</dt>
                      <dd>{personalSnapshot.phone_number}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Bottom row: Order summary and actions */}
              <div className={styles.bottomSummaryRow}>
                <div className={styles.panel}>
                  <h3>Order Summary</h3>
                  {isPaidConsultation ? (
                    <div className={styles.couponBlock}>
                      <label className={styles.formField}>
                        <span>Coupon Code</span>
                        <div className={styles.inlineActions}>
                          <input
                            type="text"
                            value={couponCode}
                            onChange={(event) => {
                              setCouponCode(event.target.value);
                              setCouponPreview(null);
                            }}
                            placeholder="Enter coupon code"
                            disabled={submitting || couponApplying || paymentWindowOpen}
                          />
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => void handleApplyCoupon()}
                            disabled={!couponCode.trim() || couponApplying || submitting}
                          >
                            {couponApplying ? 'Applying...' : 'Apply'}
                          </button>
                        </div>
                      </label>
                      {couponPreview?.valid ? (
                        <p className={styles.description}>
                          Discount applied:{' '}
                          {formatCurrencyAmount(
                            couponPreview.discountAmount,
                            couponPreview.currency
                          )}
                        </p>
                      ) : couponPreview?.error ? (
                        <p className={styles.description}>{couponPreview.error}</p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className={styles.orderRows}>
                    <div>
                      <span>Healer fee</span>
                      <strong>{formatCurrencyAmount(baseFee, healer.feeCurrency)}</strong>
                    </div>
                    {couponPreview?.valid ? (
                      <div>
                        <span>Coupon discount</span>
                        <strong>
                          -{formatCurrencyAmount(couponPreview.discountAmount, couponPreview.currency)}
                        </strong>
                      </div>
                    ) : null}
                    <div className={styles.totalRow}>
                      <span>Total</span>
                      <strong>{formatCurrencyAmount(totalAmount, totalCurrency)}</strong>
                    </div>
                  </div>

                  <label className={styles.checkboxRow} style={{ marginTop: '16px', marginBottom: '16px' }}>
                    <input type="checkbox" checked readOnly />
                    <span>Email verified and consent accepted</span>
                  </label>

                  <button
                    className={styles.primaryButton}
                    type="button"
                    onClick={() => void handleBook()}
                    disabled={submitting || paymentWindowOpen}
                  >
                    {submitting
                      ? isPaidConsultation
                        ? 'Opening payment...'
                        : 'Booking...'
                      : paymentWindowOpen
                        ? 'Complete payment in Razorpay'
                        : isPaidConsultation
                          ? 'Pay and Book'
                          : 'Book Appointment'}
                  </button>
                </div>
              </div>

              <div className={styles.actions} style={{ marginTop: '20px' }}>
                <button className={styles.secondaryButton} type="button" onClick={() => setStep(2)}>
                  Back
                </button>
              </div>
            </section>
          ) : null}
    </div>
  );

  if (isFullPage) {
    return (
      <div className={styles.wizardPageWrapper}>
        <div className={styles.wizardModal}>
          {submitting && (
            <div className={styles.submittingOverlay}>
              <span className={styles.loader} />
              <p>{isPaidConsultation ? 'Opening payment gateway...' : 'Confirming your consultation...'}</p>
            </div>
          )}
          {renderContent()}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.wizardModal} onClick={(event) => event.stopPropagation()}>
        {submitting && (
          <div className={styles.submittingOverlay}>
            <span className={styles.loader} />
            <p>{isPaidConsultation ? 'Opening payment gateway...' : 'Confirming your consultation...'}</p>
          </div>
        )}
        {onClose && (
          <button className={styles.closeButton} onClick={onClose} aria-label="Close modal" disabled={submitting}>
            &times;
          </button>
        )}
        {renderContent()}
      </div>
    </div>
  );
}
