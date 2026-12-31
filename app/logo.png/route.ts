import {logoImage} from '@/lib/link-image';

// The icon as a PNG, for search engines and home screens that do not take the SVG.
export const dynamic = 'force-static';
export const GET = () => logoImage();
