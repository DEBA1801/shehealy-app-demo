import { hasBrowserTrackingConsent } from './trackingConsent.ts';

type MetaStandardEventName =
  | 'CompleteRegistration'
  | 'Lead'
  | 'PageView'
  | 'Schedule'
  | 'ViewContent';

type MetaEventParameters = Record<string, string | number | boolean>;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

function createMetaEventId(eventName: MetaStandardEventName): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return `${eventName.toLowerCase()}.${randomPart}`;
}

function postConversionsApiEvent(params: {
  eventName: MetaStandardEventName;
  eventId: string;
  customData: MetaEventParameters;
}): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }

  void window
    .fetch('/api/meta/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_name: params.eventName,
        event_id: params.eventId,
        event_source_url: window.location.href,
        custom_data: params.customData,
      }),
      credentials: 'same-origin',
      keepalive: true,
    })
    .catch(() => {
      // Browser Pixel delivery remains useful when the server event is unavailable.
    });
}

function sendMetaEvent(params: {
  eventName: MetaStandardEventName;
  customData?: MetaEventParameters;
  deduplicationKey?: string;
}): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (!hasBrowserTrackingConsent('marketing')) {
    return;
  }

  const storageKey = params.deduplicationKey
    ? `shehealy:meta:${params.eventName}:${params.deduplicationKey}`
    : null;

  try {
    if (storageKey && window.sessionStorage.getItem(storageKey)) {
      return;
    }
  } catch {
    // Tracking should still work when storage is unavailable.
  }

  const eventId = createMetaEventId(params.eventName);
  const customData = params.customData ?? {};
  let browserEventSent = false;

  if (typeof window.fbq === 'function') {
    window.fbq('track', params.eventName, customData, { eventID: eventId });
    browserEventSent = true;
  }

  postConversionsApiEvent({
    eventName: params.eventName,
    eventId,
    customData,
  });

  if (storageKey && browserEventSent) {
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // A storage failure must not affect the completed user action.
    }
  }
}

export function trackMetaRegistration(params: {
  method: 'otp' | 'password';
}): void {
  sendMetaEvent({
    eventName: 'CompleteRegistration',
    customData: { registration_method: params.method },
    deduplicationKey: `registration:${params.method}`,
  });
}

export function trackMetaPageView(): void {
  sendMetaEvent({ eventName: 'PageView' });
}

export function trackMetaLead(): void {
  sendMetaEvent({
    eventName: 'Lead',
    customData: { lead_type: 'contact' },
  });
}

export function trackMetaSchedule(params: {
  appointmentId: string;
  value?: number;
  currency?: string;
}): void {
  const customData: MetaEventParameters = {
    content_category: 'consultation',
  };

  if (
    typeof params.value === 'number' &&
    params.value > 0 &&
    typeof params.currency === 'string'
  ) {
    customData.value = params.value;
    customData.currency = params.currency.toUpperCase();
  }

  sendMetaEvent({
    eventName: 'Schedule',
    customData,
    deduplicationKey: `appointment:${params.appointmentId}`,
  });
}

export function trackMetaViewContent(pathname: string): void {
  if (!/^\/healers\/[^/]+\/?$/.test(pathname)) {
    return;
  }

  sendMetaEvent({
    eventName: 'ViewContent',
    customData: {
      content_type: 'provider_profile',
      content_category: 'consultation',
    },
    deduplicationKey: pathname,
  });
}
