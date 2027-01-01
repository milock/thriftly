/**
 * Pages to make during the build. A preview makes a handful and the rest on their first visit, because Vercel
 * charges for storing every build. Production and GitHub's checks make them all. Never returns an empty list for a
 * full one: with one empty list Next.js makes none at all.
 */
export const prerendered = <T>(pages: T[]): T[] => process.env.VERCEL_ENV === 'preview' ? pages.slice(0, 5) : pages;
