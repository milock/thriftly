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

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender|pingdom|uptime|monitor|facebookexternalhit|bytespider/i;
/** Only real visits to the live site: no previews, local work, automated browsers or crawlers. */
export function isRealVisit(visit: {hostname: string; userAgent: string; automated: boolean}): boolean {
  return /^(www\.)?thriftly\.xyz$/.test(visit.hostname) && !visit.automated && !BOTS.test(visit.userAgent);
}

const SKIP_KEY = 'thriftly-skip-analytics';
/** The address the browser opened. The search page rewrites its own address soon after. */
export const openedUrl = () => performance.getEntriesByType('navigation')[0]?.name || window.location.href;

let counted: boolean | undefined;
/**
 * Whether to send this visit to Google. Opening any page with ?analytics=off leaves this
 * browser out from then on, for the people who work on the site. ?analytics=on undoes it.
 */
export function isCounted(): boolean {
  if (counted !== undefined) return counted;
  if (!GA_ID || !isRealVisit({hostname: window.location.hostname, userAgent: navigator.userAgent, automated: navigator.webdriver})) return counted = false;
  const choice = new URL(openedUrl()).searchParams.get('analytics');
  try {
    if (choice === 'off') localStorage.setItem(SKIP_KEY, '1');
    if (choice === 'on') localStorage.removeItem(SKIP_KEY);
    return counted = localStorage.getItem(SKIP_KEY) !== '1';
  } catch { return counted = choice !== 'off'; } // Storage can be blocked.
}

let started = false;
/** Loads Google's tag once, with no ad features. Every sender calls this first, because Google needs the consent settings before any event. */
export function startGoogle(): boolean {
  if (!isCounted()) return false;
  if (started) return true;
  started = true;
  const ads = {ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'};
  gtag('consent', 'default', {...ads, analytics_storage: 'denied', region: NO_COOKIE_REGIONS});
  gtag('consent', 'default', {...ads, analytics_storage: 'granted'});
  // Campaign tags are only on the address that was opened.
  const page = {page_location: safeUrl(openedUrl()), page_referrer: safeReferrer(document.referrer, window.location.origin)};
  gtag('set', page);
  gtag('js', new Date());
  gtag('config', GA_ID, {...page, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.append(script);
  return true;
}
