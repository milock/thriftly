import type { Metadata } from "next";
import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, Navigation, Phone } from "lucide-react";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { DayBar } from "@/components/day-bar";
import { AreaMap, CountryMap } from "@/components/dot-map";
import { InfoDisclosure } from "@/components/info-disclosure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { citiesInState, getCity, getState } from "@/lib/cities";
import { cityCentroid } from "@/lib/city-data";
import { nearestFirst } from "@/lib/distance";
import { allBundledStores, locateBundledStores } from "@/lib/locate";
import { storeHref } from "@/lib/store-link";
import { localizedPath } from "@/i18n/routing";

// TEMPORARY. Shows every shared primitive in its states for design review.
// The coordinator deletes this route before merging. It is in no sitemap.
export const metadata: Metadata = { title: "Design preview", robots: { index: false, follow: false } };

const NY = "America/New_York";
const DAYS: [string, string | undefined, string?][] = [
  ["Ordinary day", "Mo-Sa 09:00-21:00; Su 10:00-18:00", NY],
  ["Opens later today", "Mo-Su 16:00-20:00", NY],
  ["Closed Wednesday", "Mo-Tu 09:00-21:00; Th-Sa 09:00-21:00; Su 10:00-20:00", NY],
  ["Closed until Friday", "Fr-Su 10:00-17:00", NY],
  ["Split hours", "Mo-Su 09:00-12:00,13:00-18:00", NY],
  ["Until midnight", "Mo-Su 10:00-24:00", NY],
  ["Past midnight", "Mo-Su 00:00-02:00,10:00-24:00", NY],
  ["Always open", "24/7", NY],
  ["Hawaii", "Mo-Su 09:00-19:00", "Pacific/Honolulu"],
  ["No time zone", "Mo-Tu 09:00-21:00; We 10:00-18:00; Th-Sa 09:00-21:00; Su 10:00-20:00"],
  ["Unknown", undefined, NY],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="section-gap"><h2 className="type-section">{title}</h2><div className="mt-5">{children}</div></section>;
}

function CityExample({ slug, locale, limit = 60 }: { slug: string; locale: string; limit?: number }) {
  const city = getCity(slug)!, center = cityCentroid(slug)!;
  const stores = nearestFirst(locateBundledStores(center, city.radiusMiles)).slice(0, limit);
  return (
    <div>
      <h3 className="type-row">{city.city}, {stores.length} stores</h3>
      <AreaMap
        className="mt-3"
        label={`${stores.length} thrift stores around ${city.city}, numbered from the center out`}
        center={center}
        centerName={city.city}
        activeId={stores[2]?.id}
        markers={stores.map((store, i) => ({ id: store.id, location: store.location, number: i + 1, label: `${i + 1}. ${store.name}, ${store.street ?? store.locality}`, href: storeHref(store, locale) ?? undefined, hours: store.openingHours, timezone: store.timezone }))}
      />
    </div>
  );
}

function StateExample({ slug, locale }: { slug: string; locale: string }) {
  const state = getState(slug)!;
  const stores = allBundledStores().filter(store => store.region === state.code);
  const cities = citiesInState(state.code).flatMap(city => { const at = cityCentroid(city.slug); return at ? [{ city, at }] : []; });
  return (
    <div>
      <h3 className="type-row">{state.name}, {stores.length} stores</h3>
      <AreaMap
        className="mt-3"
        label={`${stores.length} thrift stores in ${state.name}`}
        stores={stores}
        markers={cities.map(({ city, at }) => ({ id: city.slug, location: at, name: city.city, label: city.city, href: localizedPath(`/goodwill/${city.slug}`, locale) }))}
      />
    </div>
  );
}

export default async function DesignPreview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const stores = allBundledStores();
  return (
    <div className="flex min-h-dvh flex-col">
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <h1 className="type-page">Design preview</h1>
        <p className="type-body mt-3 max-w-prose text-muted-foreground">Every shared primitive in its states. Set the browser clock to 2027-01-13T19:00:00Z for an ordinary Wednesday afternoon in New York.</p>

        <Section title="The country, open now">
          <CountryMap stores={stores} label={`${stores.length} thrift stores across the United States, densest around the big cities of the coasts and the Great Lakes.`} sweep />
        </Section>
        <Section title="The country, half width and not live">
          <div className="grid gap-8 md:grid-cols-2">
            <CountryMap stores={stores} label="Stores across the United States" />
            <CountryMap stores={stores.filter(store => store.brandId === "savers")} label="Savers stores across the United States" live={false} />
          </div>
        </Section>
        <Section title="Cities, with distance rings">
          <div className="grid gap-8 md:grid-cols-2">
            <CityExample slug="san-diego-ca" locale={locale} />
            <CityExample slug="new-york-ny" locale={locale} />
            <CityExample slug="los-angeles-ca" locale={locale} />
            <CityExample slug="boise-id" locale={locale} />
          </div>
        </Section>
        <Section title="States, fitted to their stores">
          <div className="grid gap-8 md:grid-cols-2">
            {["california", "florida", "tennessee", "alaska"].map(slug => <StateExample key={slug} slug={slug} locale={locale} />)}
          </div>
        </Section>

        <Section title="Day bar, row">
          <ul className="divide-y divide-border border-y border-border">
            {DAYS.map(([name, hours, timezone]) => (
              <li key={name} className="grid gap-x-8 gap-y-2 py-3 sm:grid-cols-[12rem_1fr] sm:items-center"><span className="type-row">{name}</span><DayBar hours={hours} timezone={timezone} /></li>
            ))}
          </ul>
        </Section>
        <Section title="Day bar, card">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DAYS.map(([name, hours, timezone]) => (
              <div key={name} className="surface p-5"><h3 className="type-row mb-3">{name}</h3><DayBar size="card" hours={hours} timezone={timezone} /></div>
            ))}
          </div>
        </Section>

        <Section title="Type">
          <div className="space-y-4">
            <p className="type-page">Page title</p>
            <p className="type-section">Section title</p>
            <p className="type-row">Row title, 1430 Garnet Ave</p>
            <p className="type-body max-w-prose">Body text. Thriftly helps you decide which thrift store to go to today, then get there. Hours come from the operator or from OpenStreetMap.</p>
            <p className="type-support text-muted-foreground">Supporting text, 4.2 mi from downtown</p>
          </div>
        </Section>
        <Section title="Controls">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="brand" size="lg">Find stores near me <ArrowRight className="rtl:rotate-180" /></Button>
            <Button size="lg"><Navigation /> Directions</Button>
            <Button>Default</Button>
            <Button variant="outline"><Phone /> (858) 274-4960</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button variant="destructive">Remove</Button>
            <Button size="sm" variant="outline">Small</Button>
            <Button size="icon" variant="outline" aria-label="Directions"><Navigation /></Button>
            <Button disabled>Disabled</Button>
            <InfoDisclosure label="Where this comes from">A popover on the raised surface.</InfoDisclosure>
          </div>
          <Input className="mt-4 max-w-sm" placeholder="ZIP code or address" aria-label="Example field" />
        </Section>
        <Section title="Surfaces">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="surface p-5">surface: a card or map on the page</div>
            <div className="surface-raised p-5">surface-raised: floats above the page</div>
            <div className="rounded-lg bg-track p-5">track: the empty part of a bar</div>
          </div>
        </Section>
      </main>
      <CityFooter />
    </div>
  );
}
