import {RankingsPage, rankingsMetadata} from '@/components/rankings/page';
import type {SearchParams} from '@/lib/ranking-query';

type Props = {params: Promise<{locale: string}>; searchParams: Promise<SearchParams>};
export async function generateMetadata({params}: Props) { return rankingsMetadata((await params).locale); }
export default async function Rankings({params, searchParams}: Props) { return <RankingsPage locale={(await params).locale} params={await searchParams} />; }
