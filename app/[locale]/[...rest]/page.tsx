import {notFound} from 'next/navigation';

/** Any address no other page answers, such as /es/a/b/c, gets the site's own not-found page in its language. */
export default function UnknownPage() { notFound(); }
