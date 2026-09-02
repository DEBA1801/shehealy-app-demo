export const META_EVENT_NAMES = [
  'CompleteRegistration',
  'Lead',
  'PageView',
  'Schedule',
  'ViewContent',
] as const;

export type MetaEventName = (typeof META_EVENT_NAMES)[number];

type MetaCustomData = Record<string, string | number | boolean>;

const ALLOWED_CUSTOM_DATA_KEYS: Record<MetaEventName, ReadonlySet<string>> = {
  CompleteRegistration: new Set(['registration_method']),
  Lead: new Set(['lead_type']),
  PageView: new Set(),
  Schedule: new Set(['content_category', 'currency', 'value']),
  ViewContent: new Set(['content_category', 'content_type']),
};

export function isMetaEventName(value: unknown): value is MetaEventName {
  return (
    typeof value === 'string' &&
    META_EVENT_NAMES.includes(value as MetaEventName)
  );
}

export function isValidMetaEventId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 128 &&
    /^[A-Za-z0-9._:-]+$/.test(value)
  );
}

export function sanitizeMetaCustomData(
  eventName: MetaEventName,
  value: unknown,
): MetaCustomData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  const result: MetaCustomData = {};
  const allowedKeys = ALLOWED_CUSTOM_DATA_KEYS[eventName];

  for (const [key, entry] of Object.entries(value)) {
    if (!allowedKeys.has(key)) {
      continue;
    }

    if (
      (typeof entry === 'string' && entry.length <= 100) ||
      (typeof entry === 'number' && Number.isFinite(entry)) ||
      typeof entry === 'boolean'
    ) {
      result[key] = entry;
    }
  }

  return result;
}

export function isAllowedMetaSourceUrl(
  value: unknown,
  allowedOrigins: ReadonlySet<string>,
): value is string {
  if (typeof value !== 'string' || value.length > 2048) {
    return false;
  }

  try {
    const url = new URL(value);
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      allowedOrigins.has(url.origin)
    );
  } catch {
    return false;
  }
}
