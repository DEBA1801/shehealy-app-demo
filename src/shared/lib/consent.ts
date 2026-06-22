export const CURRENT_CONSENT_VERSION = '2026-06-22';

export type ConsentState = {
  consent_to_ai: boolean;
  consent_to_data_processing: boolean;
  consent_version: string | null;
};

export function requiresCurrentConsent(consent: ConsentState | null): boolean {
  return (
    !consent ||
    !consent.consent_to_ai ||
    !consent.consent_to_data_processing ||
    consent.consent_version !== CURRENT_CONSENT_VERSION
  );
}
