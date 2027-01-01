import {RankingsPage, rankingsMetadata} from '@/components/rankings/page';
import type {SearchParams} from '@/lib/ranking-query';

type Props = {params: Promise<{locale: string; state: string}>; searchParams: Promise<SearchParams>};
export async function generateMetadata({params}: Props) { const {locale, state} = await params; return rankingsMetadata(locale, state); }
export default async function StateRankings({params, searchParams}: Props) { const {locale, state} = await params; return <RankingsPage locale={locale} state={state} params={await searchParams} />; }
