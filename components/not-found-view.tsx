"use client";

import { useTranslations } from "next-intl";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { LocationSearch } from "@/components/location-search";
import { Link, useRouter } from "@/i18n/navigation";
import { NOT_FOUND_CITIES } from "@/lib/not-found-cities";

export function NotFoundView() {
  const t = useTranslations("pages");
  const d = useTranslations("directory");
  const router = useRouter();
  return (
    <div className="flex min-h-dvh flex-col">
      <title>{`${t("notFound")} | Thriftly`}</title>
      <CityHeader search={false} />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <div className="grid gap-x-16 gap-y-10 sm:mt-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <h1 className="type-page max-w-[18ch]">{t("notFoundTitle")}</h1>
            <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">{t("notFoundBody")}</p>
            {/* Green, because finding a store is this page's one main action. In a form under 19rem wide
                (a small phone, or enlarged text) the basis is huge, so the field takes a whole row and
                both buttons move under it. In a wider one the basis is zero and all three share a row. */}
            <LocationSearch
              className="mt-6 max-w-xl flex-wrap [&>div]:max-w-full [&>div]:grow-[99] [&>div]:basis-[calc((19rem-100%)*999)] max-sm:[&>[type=submit]]:grow [&>[type=submit]]:bg-brand [&>[type=submit]]:text-brand-foreground [&>[type=submit]]:hover:bg-brand/90"
              onLocate={({ lat, lon }) => router.push(`/search?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`)}
            />
          </div>
          <section aria-labelledby="not-found-cities" className="lg:pt-1.5">
            <h2 id="not-found-cities" className="type-row">{t("notFoundCities")}</h2>
            <ul className="mt-1 grid gap-x-8 min-[22rem]:grid-cols-2">
              {NOT_FOUND_CITIES.map(([slug, name]) => (
                <li key={slug}><Link href={`/thrift-stores/${slug}`} prefetch={false} className="flex min-h-12 items-center border-b border-border underline-offset-4 hover:underline"><bdi>{name}</bdi></Link></li>
              ))}
            </ul>
            <p className="mt-2 flex flex-wrap gap-x-6 font-medium">
              <Link href="/thrift-stores" className="inline-flex min-h-11 items-center underline underline-offset-4">{d("browseCities")}</Link>
              <Link href="/goodwill" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("hubShort")}</Link>
            </p>
          </section>
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
