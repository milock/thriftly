/** The "G-..." Measurement ID. Set for production only, so previews and tests are not counted. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '';

/** Places that require consent before analytics cookies. Visits there are counted without cookies. */
export const NO_COOKIE_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];

/**
 * An address that is safe to send. Search addresses hold the visitor's place, which can be
 * their exact position, so only campaign tags survive.
 */
export function safeUrl(href: string): string {
  const url = new URL(href);
  const kept = [...url.searchParams].filter(([name]) => name.startsWith('utm_'));
  return url.origin + url.pathname + (kept.length ? `?${new URLSearchParams(kept)}` : '');
}
/** Where the visit came from. Only our own addresses can hold a searched place. */
export function safeReferrer(referrer: string, origin: string): string {
  try { return new URL(referrer).origin === origin ? safeUrl(referrer) : referrer; } catch { return ''; }
}

/** "Store website" becomes "store_website", the form Google expects. */
export const eventName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

type GtagWindow = Window & {dataLayer?: unknown[]};
/** Google reads the `arguments` object itself. An ordinary array is ignored. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  ((window as GtagWindow).dataLayer ??= []).push(arguments);
}
