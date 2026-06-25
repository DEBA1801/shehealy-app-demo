'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import type { HealerRecord } from '@/src/shared/lib/healers';
import type {
  HealieDashboardAppointment,
  HealiePaginatedCollection,
} from '@/src/features/healie/lib/healiePortal';
import type {
  AppointmentDetail,
  AppointmentRecord,
} from '@/src/shared/lib/appointments';
import styles from '@/src/features/healie/components/HealerBookingCard.module.css';
import {
  clientAuthedFetchJson,
  getClientAccessToken,
} from '@/src/shared/lib/clientSession';
import {
  buildHealieConsultationPreview,
  cacheHealieConsultationPreview,
} from '@/src/features/healie/lib/consultationPreviewCache';
import { buildAuthHref } from '@/src/shared/lib/authRouting';
import HealerBookingModal from './HealerBookingModal';

type HealerBookingCardProps = {
  healer: HealerRecord;
  initialSelectedSlotId?: string;
  isCompact?: boolean;
  autoOpenBooking?: boolean;
  isPortal?: boolean;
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
      error_code?: 'consultation_profile_incomplete';
      missing_fields?: string[];
      redirect_to?: string;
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

function getLocalDateKey(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 10);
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

function formatCurrencyAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export default function HealerBookingCard({
  healer,
  initialSelectedSlotId,
  isCompact = false,
  autoOpenBooking = false,
  isPortal = true,
}: HealerBookingCardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryBook = searchParams?.get('book');
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (autoOpenBooking || queryBook === '1') {
      setIsModalOpen(true);
    }
  }, [autoOpenBooking, queryBook]);

  const hasOpenSlots = healer.slots.length > 0;
  const initialSlotId =
    healer.slots.some((slot) => slot.id === initialSelectedSlotId)
      ? initialSelectedSlotId ?? ''
      : '';
  const [selectedSlotId, setSelectedSlotId] = useState(initialSlotId);
  const [bookingNotes, setBookingNotes] = useState('');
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
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<HealieDashboardAppointment[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState(
    initialSlotId
      ? getLocalDateKey(
          healer.slots.find((slot) => slot.id === initialSlotId)?.startsAt ?? ''
        )
      : ''
  );

  useEffect(() => {
    let active = true;

    async function loadAppointments() {
      setLoadingAppointments(true);

      try {
        const data: HealiePaginatedCollection<HealieDashboardAppointment> =
          await clientAuthedFetchJson('/api/healie/appointments?bucket=upcoming&limit=50', {
          onMissingSession: () => {
            if (active) {
              setAppointments([]);
            }
          },
          defaultErrorMessage: 'We couldn\'t load your appointments. Please try reloading the page.',
        });

        if (!active) {
          return;
        }

        setAppointments(Array.isArray(data.items) ? data.items : []);
      } catch (caughtError) {
        if (!active) {
          return;
        }

        if (caughtError instanceof Error && caughtError.message === 'Your session has expired. Please sign in again.') {
          if (active) {
            setAppointments([]);
          }
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : 'Something went wrong while loading existing appointments.'
        );
      } finally {
        if (active) {
          setLoadingAppointments(false);
        }
      }
    }

    void loadAppointments();

    return () => {
      active = false;
    };
  }, []);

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
          .map((appointment) => {
            const matchingSlot = healer.slots.find(
              (slot) => slot.id === appointment.slot_id
            );

            return matchingSlot?.id ?? '';
          })
          .filter(Boolean)
      ),
    [appointments, healer.id, healer.slots]
  );
  const isPaidConsultation = Boolean(healer.feeAmount && healer.feeAmount > 0);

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

    if (slotStillVisible) {
      return;
    }
    setSelectedSlotId('');
  }, [selectedDateKey, selectedDateSlots, selectedGroup, selectedSlotId, slotGroups]);

  useEffect(() => {
    setCouponPreview(null);
  }, [selectedSlotId]);

  const selectedSlot = healer.slots.find((slot) => slot.id === selectedSlotId) ?? null;
  const canSubmitBooking =
    Boolean(selectedDateKey) &&
    Boolean(selectedSlotId) &&
    !bookedSlotIds.has(selectedSlotId) &&
    !loadingAppointments &&
    !submitting &&
    !couponApplying &&
    !paymentWindowOpen;

  async function handleApplyCoupon() {
    setError(null);
    setSuccessMessage(null);

    if (!selectedSlotId || !couponCode.trim()) {
      setError('Please select an availability slot before applying a coupon.');
      return;
    }

    setCouponApplying(true);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        throw new Error('Your session has expired. Please sign in again.');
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

    if (!selectedSlotId) {
      setError('Please select an availability slot to book your appointment.');
      return;
    }

    setSubmitting(true);

    try {
      const accessToken = await getClientAccessToken();

      if (!accessToken) {
        const basePath = isPortal ? `/healie/healers/${healer.id}` : `/healers/${healer.id}`;
        const nextPath = selectedSlotId
          ? `${basePath}?slot=${encodeURIComponent(selectedSlotId)}&book=1`
          : `${basePath}?book=1`;

        router.push(buildAuthHref({ nextPath, type: 'healie' }));
        return;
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
          booking_notes: bookingNotes.trim(),
          coupon_code: couponCode.trim()
            ? couponPreview?.valid
              ? couponPreview.couponCode
              : couponCode.trim()
            : null,
          healer_profile_path: `${isPortal ? '/healie/healers' : '/healers'}/${healer.id}?slot=${encodeURIComponent(selectedSlotId)}`,
        }),
      });

      const data = (await response.json()) as CreateAppointmentApiResponse;

      if (
        !response.ok &&
        'error_code' in data &&
        data.error_code === 'consultation_profile_incomplete' &&
        data.redirect_to
      ) {
        router.push(data.redirect_to);
        return;
      }

      if (!response.ok || 'error' in data) {
        throw new Error(
          'error' in data ? data.error : 'Failed to create your appointment.'
        );
      }

      if (data.payment) {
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
        await loadRazorpayCheckoutScript();

        if (!window.Razorpay) {
          throw new Error('Razorpay checkout is not available.');
        }

        const checkout = data.payment.checkout;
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
                    status: 'requested',
                    cancelled_by_role: null,
                    healie_cancellation_requested_at: null,
                    booking_notes: data.appointment.booking_notes,
                  },
                ]);
                cacheHealieConsultationPreview(
                  buildHealieConsultationPreview({
                    appointment: data.appointment,
                    healer,
                    status: 'requested',
                  })
                );
                setBookingNotes('');
                setCouponCode('');
                setCouponPreview(null);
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
      const consultationHref = `/healie/consultations/${data.appointment.id}`;
      cacheHealieConsultationPreview(
        buildHealieConsultationPreview({
          appointment: data.appointment,
          healer,
        })
      );
      router.prefetch(consultationHref);
      setSuccessMessage(
        `Booked ${healer.name} for ${selectedSlot?.label ?? 'your selected slot'}.`
      );
      setBookingNotes('');
      setCouponCode('');
      setCouponPreview(null);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Something went wrong while booking your appointment.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!isCompact) {
    return (
      <>
        <article className={styles.card}>
          <p className={styles.kicker}>Healer Booking</p>
          <h2 className={styles.title}>Book a consultation</h2>
          <p className={styles.body} style={{ marginTop: '12px' }}>
            Select a slot, complete your profile, and book your session with this healer.
          </p>
          <div className={styles.actions} style={{ marginTop: '20px' }}>
            <button
              className={styles.primaryButton}
              type="button"
              onClick={() => setIsModalOpen(true)}
            >
              Book a consultation now
            </button>
          </div>
        </article>

        {isModalOpen && (
          <HealerBookingModal
            healer={healer}
            initialSelectedSlotId={initialSelectedSlotId}
            onClose={() => setIsModalOpen(false)}
            isPortal={isPortal}
          />
        )}
      </>
    );
  }

  return (
    <article className={`${styles.card} ${styles.compactCard}`}>
      <p className={styles.kicker}>Slot Selection</p>
      <h2 className={styles.title}>Choose a consultation slot</h2>
      <p className={styles.body}>
        {hasOpenSlots
          ? 'This is a two-step booking flow: first choose an available date, then select a time.'
          : "This healer doesn't have an open slot right now. Please check back later."}
      </p>


      {hasOpenSlots ? (
        <>
          <div className={styles.selectionStack}>
            {selectedGroup ? (
              <div className={styles.group}>
                <div className={styles.stepHeader}>
                  <p className={styles.groupLabel}>
                    Step 2: Choose a time for {selectedGroup.label}
                  </p>
                  <button
                    className={styles.backButton}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey('');
                      setSelectedSlotId('');
                    }}
                  >
                    Back to dates
                  </button>
                </div>

                <div className={styles.timeGrid}>
                  {selectedDateSlots.map((slot) => {
                    const isBooked = bookedSlotIds.has(slot.id);

                    return (
                      <label
                        key={slot.id}
                        className={`${styles.timeCard} ${selectedSlotId === slot.id ? styles.timeCardActive : ''} ${
                          isBooked ? styles.slotCardBooked : ''
                        }`.trim()}
                      >
                        <input
                          className={styles.timeInput}
                          type="checkbox"
                          value={slot.id}
                          checked={selectedSlotId === slot.id}
                          onChange={() => {
                            if (selectedSlotId === slot.id) {
                              setSelectedSlotId('');
                              return;
                            }

                            setSelectedSlotId(slot.id);
                          }}
                          disabled={isBooked || submitting}
                        />
                        <div>
                          <p className={styles.timeLabel}>
                            {formatTimeRangeLabel(slot.startsAt, slot.endsAt)}
                          </p>
                          <p className={styles.slotMeta}>
                            {formatModeLabel(slot.mode)} consultation
                            {slot.locationLabel ? ` • ${slot.locationLabel}` : ''}
                            {isBooked ? ' • already booked by you' : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className={styles.group}>
                <p className={styles.groupLabel}>Step 1: Choose an available date</p>
                <div className={styles.dateGrid}>
                  {slotGroups.map((group) => {
                    const availableCount = group.slots.filter((slot) => !bookedSlotIds.has(slot.id)).length;

                    return (
                      <button
                        key={group.key}
                        className={styles.dateCard}
                        type="button"
                        onClick={() => {
                          setSelectedDateKey(group.key);
                          setSelectedSlotId('');
                        }}
                      >
                        <span className={styles.dateTitle}>{group.label}</span>
                        <span className={styles.dateMeta}>
                          {availableCount} time slot{availableCount === 1 ? '' : 's'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {selectedGroup ? (
            <label className={styles.notesField}>
              <span className={styles.notesLabel}>Booking note (optional)</span>
              <textarea
                className={styles.notesInput}
                value={bookingNotes}
                onChange={(event) => setBookingNotes(event.target.value)}
                placeholder="Share what you'd like support with so the healer has context."
                rows={4}
                disabled={submitting}
              />
            </label>
          ) : null}

          {selectedGroup && isPaidConsultation ? (
            <div className={styles.notesField}>
              <span className={styles.notesLabel}>Discount coupon</span>
              <div className={styles.inlineActionRow}>
                <input
                  className={styles.couponInput}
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
              {couponPreview?.valid ? (
                <p className={styles.helperText}>
                  Fee {formatCurrencyAmount(couponPreview.baseAmount, couponPreview.currency)} •
                  Discount{' '}
                  {formatCurrencyAmount(
                    couponPreview.discountAmount,
                    couponPreview.currency
                  )}{' '}
                  • Total {formatCurrencyAmount(couponPreview.finalAmount, couponPreview.currency)}
                </p>
              ) : couponPreview?.error ? (
                <p className={styles.helperText}>{couponPreview.error}</p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className={styles.noticeCard}>
          <p className={styles.noticeTitle}>No open slots right now</p>
          <p className={styles.helperText}>
            This healer doesn&apos;t have an open slot right now. Please check back later.
          </p>
        </div>
      )}

      {error ? <div className={styles.errorCard}>{error}</div> : null}
      {successMessage ? (
        <div className={styles.successCard}>
          <p className={styles.successText}>{successMessage}</p>
          <Link className={styles.successLink} href="/healie">
            View in Healie portal
          </Link>
        </div>
      ) : null}

      {hasOpenSlots && selectedGroup ? (
        <div className={styles.actions}>
          <button
            className={`${styles.primaryButton} ${
              isPaidConsultation && submitting ? styles.payButtonLoading : ''
            }`.trim()}
            type="button"
            onClick={() => void handleBook()}
            disabled={!canSubmitBooking}
          >
            <span className={styles.primaryButtonLabel}>
              {submitting
                ? isPaidConsultation
                  ? (
                      <>
                        <span className={styles.loadingSpinner} aria-hidden="true" />
                        <span>Opening payment...</span>
                      </>
                    )
                  : 'Booking...'
                : paymentWindowOpen
                  ? 'Complete payment in Razorpay'
                : isPaidConsultation
                  ? 'Pay & Request Booking'
                  : 'Book consultation'}
            </span>
          </button>
        </div>
      ) : null}
    </article>
  );
}
