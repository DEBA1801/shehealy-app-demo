import {
  trackMetaRegistration,
  trackMetaSchedule,
} from './metaAnalytics.ts';

type AuthenticationMethod = 'otp' | 'password';
type CheckoutType = 'appointment' | 'donation';

type CheckoutEvent = {
  checkoutType: CheckoutType;
  transactionId: string;
  value: number;
  currency: string;
  itemName: string;
};

type AppointmentBookedEvent = {
  appointmentId: string;
  consultationMode: string;
  value?: number;
  currency?: string;
};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function sendEvent(
  eventName: string,
  parameters: Record<string, unknown>,
): boolean {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return false;
  }

  window.gtag('event', eventName, parameters);
  return true;
}

function sendEventOnce(
  deduplicationKey: string,
  eventName: string,
  parameters: Record<string, unknown>,
): void {
  const storageKey = `shehealy:analytics:${deduplicationKey}`;

  try {
    if (window.sessionStorage.getItem(storageKey)) {
      return;
    }

    if (sendEvent(eventName, parameters)) {
      window.sessionStorage.setItem(storageKey, '1');
    }
  } catch {
    sendEvent(eventName, parameters);
  }
}

function buildItem(params: CheckoutEvent) {
  return {
    item_id: params.checkoutType,
    item_name: params.itemName,
    item_category: params.checkoutType,
    price: params.value,
    quantity: 1,
  };
}

export function trackAuthenticationSuccess(params: {
  method: AuthenticationMethod;
  mode: 'signin' | 'signup';
}): void {
  sendEvent(params.mode === 'signup' ? 'sign_up' : 'login', {
    method: params.method,
  });

  if (params.mode === 'signup') {
    trackMetaRegistration({ method: params.method });
  }
}

export function trackCheckoutStarted(params: CheckoutEvent): void {
  sendEventOnce(
    `begin_checkout:${params.checkoutType}:${params.transactionId}`,
    'begin_checkout',
    {
      currency: params.currency.toUpperCase(),
      value: params.value,
      checkout_type: params.checkoutType,
      transaction_id: params.transactionId,
      items: [buildItem(params)],
    },
  );
}

export function trackDonationCompleted(params: {
  donationId: string;
  value: number;
  currency: string;
}): void {
  const transactionId = `donation:${params.donationId}`;
  const eventParameters = {
    transaction_id: transactionId,
    currency: params.currency.toUpperCase(),
    value: params.value,
  };

  sendEventOnce(`purchase:${transactionId}`, 'purchase', {
    ...eventParameters,
    affiliation: 'SheHealy Donations',
    checkout_type: 'donation',
    items: [
      buildItem({
        checkoutType: 'donation',
        transactionId,
        value: params.value,
        currency: params.currency,
        itemName: 'SheHealy donation',
      }),
    ],
  });

  sendEventOnce(
    `donation_completed:${transactionId}`,
    'donation_completed',
    eventParameters,
  );
}

export function trackAppointmentBooked(params: AppointmentBookedEvent): void {
  const transactionId = `appointment:${params.appointmentId}`;
  const hasPayment =
    typeof params.value === 'number' &&
    params.value > 0 &&
    typeof params.currency === 'string';

  if (hasPayment) {
    sendEventOnce(`purchase:${transactionId}`, 'purchase', {
      transaction_id: transactionId,
      affiliation: 'SheHealy Appointments',
      currency: params.currency?.toUpperCase(),
      value: params.value,
      checkout_type: 'appointment',
      items: [
        {
          item_id: 'appointment',
          item_name: 'Consultation booking',
          item_category: 'appointment',
          price: params.value,
          quantity: 1,
        },
      ],
    });
  }

  sendEventOnce(`appointment_booked:${transactionId}`, 'appointment_booked', {
    transaction_id: transactionId,
    consultation_mode: params.consultationMode,
    payment_required: hasPayment,
  });

  trackMetaSchedule(params);
}
