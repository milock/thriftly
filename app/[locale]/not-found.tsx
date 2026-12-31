import type {Metadata} from 'next';
import {NotFoundPage} from '@/components/not-found-page';

// Reading the language here would need the request, which a prerendered address must not do: the
// answer would be a server error instead of a 404. The page itself writes its title.
export const metadata: Metadata = {title: {absolute: ''}, robots: {index: false, follow: true}, description: null, alternates: null, openGraph: null, twitter: null};

// Next.js sends this file's output along with every page, so it holds only a reference.
export default function NotFound() { return <NotFoundPage />; }
