export const TRACKING_CONSENT_COOKIE_NAME = 'shehealy-tracking-consent';
export const CURRENT_TRACKING_CONSENT_VERSION = '2026-09-02';
export const TRACKING_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export type TrackingConsentCategory = 'analytics' | 'marketing';

export type TrackingConsentPreferences = {
  version: string;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function createTrackingConsentPreferences(params: {
  analytics: boolean;
  marketing: boolean;
  updatedAt?: string;
}): TrackingConsentPreferences {
  return {
    version: CURRENT_TRACKING_CONSENT_VERSION,
    analytics: params.analytics,
    marketing: params.marketing,
    updatedAt: params.updatedAt ?? new Date().toISOString(),
  };
}

export function parseTrackingConsentCookie(
  value: string | null | undefined,
): TrackingConsentPreferences | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as unknown;

    if (
      !isRecord(parsed) ||
      parsed.version !== CURRENT_TRACKING_CONSENT_VERSION ||
      typeof parsed.analytics !== 'boolean' ||
      typeof parsed.marketing !== 'boolean' ||
      typeof parsed.updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(parsed.updatedAt))
    ) {
      return null;
    }

    return {
      version: parsed.version,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function getCookieValue(
  cookieHeader: string,
  cookieName: string,
): string | null {
  for (const entry of cookieHeader.split(';')) {
    const separatorIndex = entry.indexOf('=');

    if (separatorIndex < 0) {
      continue;
    }

    const name = entry.slice(0, separatorIndex).trim();

    if (name === cookieName) {
      return entry.slice(separatorIndex + 1).trim();
    }
  }

  return null;
}

export function readBrowserTrackingConsent(): TrackingConsentPreferences | null {
  if (typeof document === 'undefined') {
    return null;
  }

  return parseTrackingConsentCookie(
    getCookieValue(document.cookie, TRACKING_CONSENT_COOKIE_NAME),
  );
}

export function hasBrowserTrackingConsent(
  category: TrackingConsentCategory,
): boolean {
  return readBrowserTrackingConsent()?.[category] === true;
}

export function writeBrowserTrackingConsent(
  preferences: TrackingConsentPreferences,
): void {
  if (typeof document === 'undefined') {
    return;
  }

  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${TRACKING_CONSENT_COOKIE_NAME}=${encodeURIComponent(
    JSON.stringify(preferences),
  )}; Path=/; Max-Age=${TRACKING_CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}

function expireBrowserCookie(name: string, domain?: string): void {
  const domainAttribute = domain ? `; Domain=${domain}` : '';
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${domainAttribute}`;
}

export function clearOptionalTrackingCookies(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const optionalCookieNames = document.cookie
    .split(';')
    .map((entry) => entry.slice(0, entry.indexOf('=')).trim())
    .filter(
      (name) =>
        name === '_fbp' ||
        name === '_fbc' ||
        name === '_gid' ||
        name === '_gat' ||
        name.startsWith('_ga') ||
        name.startsWith('_gcl_'),
    );
  const hostname = window.location.hostname;
  const rootDomain = hostname.endsWith('.shehealy.com') ? '.shehealy.com' : null;

  for (const name of optionalCookieNames) {
    expireBrowserCookie(name);
    expireBrowserCookie(name, hostname);
    if (rootDomain) expireBrowserCookie(name, rootDomain);
  }
}
