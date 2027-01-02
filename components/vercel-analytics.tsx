'use client';
import {Analytics} from '@vercel/analytics/next';
import {safeUrl} from '@/lib/google-analytics';

/** Vercel's page counts. Search addresses hold the visitor's place, so it is taken out before anything is sent. */
export function VercelAnalytics() {
  return <Analytics beforeSend={event => ({...event, url: safeUrl(event.url)})}/>;
}
