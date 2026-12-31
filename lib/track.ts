import {track as trackVercel} from '@vercel/analytics';
import {eventName, gtag, startGoogle} from '@/lib/google-analytics';

/** Counts one action, in Vercel's analytics and in Google's for real visits. Never pass what a visitor typed. */
export function track(name: string, details: Record<string, string> = {}) {
  trackVercel(name, details);
  if (startGoogle()) gtag('event', eventName(name), details);
}
