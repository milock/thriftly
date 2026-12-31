import {track as trackVercel} from '@vercel/analytics';
import {eventName, GA_ID, gtag} from '@/lib/google-analytics';

/** Counts one action, in Vercel's analytics and in Google's when it is on. Never pass what a visitor typed. */
export function track(name: string, details: Record<string, string> = {}) {
  trackVercel(name, details);
  if (GA_ID) gtag('event', eventName(name), details);
}
