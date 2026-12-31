import type {Metadata} from 'next';
import {getTranslations} from 'next-intl/server';
import {NotFoundPage} from '@/components/not-found-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return {title: {absolute: `${t('notFound')} | Thriftly`}, robots: {index: false, follow: true}, description: null, alternates: null, openGraph: null, twitter: null};
}

// Next.js sends this file's output along with every page, so it holds only a reference.
export default function NotFound() { return <NotFoundPage />; }
