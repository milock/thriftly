import {notFound} from 'next/navigation';

/** Without this the page takes the home page's title and canonical address once it is drawn in the browser. */
export async function generateMetadata() { notFound(); }

/** Any address no other page answers, such as /es/a/b/c, gets the site's own not-found page in its language. */
export default function UnknownPage() { notFound(); }
