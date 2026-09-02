'use client';

export const OPEN_COOKIE_SETTINGS_EVENT = 'shehealy:open-cookie-settings';

export function CookieSettingsButton({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      className={`cursor-pointer transition-colors duration-200 hover:text-shehealy-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shehealy-lilac-400 focus-visible:ring-offset-2 ${className}`}
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
    >
      Cookie settings
    </button>
  );
}
