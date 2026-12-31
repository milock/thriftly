# Thriftly design system

What is built and how to use it. PRODUCT.md says what the product is for.

People bring two questions: is it open, and where is it. Two devices answer them, drawn from our own list, always beside words that say the same thing.

## The day bar: time

Today's opening span on a quiet track, with a line at the time now at that store. Every bar shares one scale, 6 AM to 11 PM, so a column of them can be compared. A day that runs outside it widens its own bar.

```tsx
import { DayBar } from "@/components/day-bar";

<DayBar hours={store.openingHours} timezone={store.timezone} />              // a list row
<DayBar hours={store.openingHours} timezone={store.timezone} size="card" />  // a card, with opening and closing times under the bar
```

It brings its own words ("Open until 9 PM"), so do not add another status next to it. The prerendered page shows the week in words and the usual day in grey; the browser then adds the time now and the color. On a holiday it stays grey, gives the usual hours and says they may differ. When the next opening falls on a holiday it says only "Closed now". Without hours it says so and draws no bar. For a whole week, use the chart on the store page (`components/store-page/hours-chart.tsx`), which shares the scale code in `lib/day-bar.ts`.

It keeps the same height before and after the browser answers. In a very narrow box that can mean an empty second line.

A client component that renders it needs the `ui` and `store` messages.

## The dot map: place

Every dot is a real store. No tiles, no requests, no outlines. A green dot is open now. Dots that would overlap move just far enough apart to be counted, but on the country map no more than about 18 miles, so a big city keeps its shape. The key under a map gives the counts in words.

```tsx
import { AreaMap, CountryMap } from "@/components/dot-map";

// The country. About 10 KB compressed for all 2,454 stores.
<CountryMap stores={stores} label="2,454 thrift stores across the United States" />

// A city: numbers match the list beside it, rings show miles from the center.
<AreaMap
  label="26 thrift stores around San Diego"
  center={center}
  centerName="San Diego"
  activeId={activeId}
  markers={stores.map((store, i) => ({
    id: store.id, location: store.location, number: i + 1,
    label: `${i + 1}. ${store.name}, ${store.street}`,
    href: storeHref(store, locale) ?? undefined,
    hours: store.openingHours, timezone: store.timezone,
  }))}
/>

// A state: every store as a dot, its cities as named links, the largest first.
<AreaMap label="132 thrift stores in Florida" stores={stores} markers={citiesInState("FL").map(city => ({
  id: city.slug, location: cityCentroid(city.slug)!, name: city.city, label: city.city,
  href: localizedPath(`/goodwill/${city.slug}`, locale) }))} />
```

- `label` is the text equivalent. Say what the picture shows, with its numbers, in the page's language.
- `sweep` lights the country from east to west. Only the home page uses it. `live={false}` leaves out open and closed.
- Give a marker a `number` (a store) or a `name` (a city). A city is only its name, with no mark, so nothing but a store looks like a store. Names get room in the order given. One that does not fit, or has no store within 25 miles, is left out, and the list beside the map still has it.
- Up to about 60 markers. A marker without an `href` is not a link. One that had to move more than its own width keeps a line to its real place.
- Markers and names are sized in px, because their places are worked out in px. The list beside the map grows with the reader's text size.
- The map takes the shape of the ground it covers, which can be tall. Give it half a desktop page, not all of it. Set `aspect` (width over height) only to fit a fixed space.
- To connect a list, pass `activeId` and find markers with `[data-map-marker="<id>"]`.
- Keep the list. The map never replaces it.

## Tokens

All in `app/globals.css`, with Tailwind names.

| Color | For |
|---|---|
| `brand` | The one main action of a view, "open", and the focus ring. Nothing else is green. The score scale in `lib/score-color.ts` is data and stays with scores. |
| `primary` | Solid ink, for main actions where green is taken. |
| `foreground`, `muted-foreground` | Text. Muted passes 4.5:1 on every surface. Do not lower it with opacity. |
| `track`, `dot` | The empty part of a bar. A store not known to be open. |

| Type | Size | For |
|---|---|---|
| `type-page` | 30 to 44px | The h1 |
| `type-section` | 20 to 24px | An h2 |
| `type-row` | 17px | A store or city name in a list |
| `type-body` | 16px | Text |
| `type-support` | 14px | Address, distance, sources |

Nothing people need is smaller than 13px. The classes set no color. They are not called `text-*` because `cn()` would take them for colors and drop one.

| Layout | |
|---|---|
| `page-width` | The one container, 72rem. Header, content and footer share its edges. Limit the measure of text inside it, not the container. |
| `page-body` | Space above and below a page's content |
| `section-gap` | Space between sections. Inside a section, stay tight. |
| `surface` | A card or a map on the page: a hairline, no shadow |
| `surface-raised` | Only what floats: menus, popovers, sheets |

| Motion | |
|---|---|
| `duration-fast` 120ms | Hover, press, color, a menu or popover |
| `duration-base` 200ms | A sheet or a disclosure |
| `duration-slow` 360ms | A day bar drawing once, a map lighting |
| `ease-out`, `ease-in-out` | Entering or answering. Moving across the screen. |

Move only `transform` and `opacity`. No looping, no fade-in on scroll, nothing over 500ms except the home map. The largest text or image never starts hidden. Reduced motion is handled in `globals.css` and shows the end state.

## Controls

Use `Button` or `buttonVariants()` from `components/ui/button.tsx`. One `brand` or `default` button per view; repeated row actions use `outline` or `ghost`. On a phone everything that can be tapped is 44px; `sm` keeps that tap area around a smaller button. Crowded map markers are the exception, with at least 24px, because the list beside them has the full-size links. Add `press` to a custom control for the shared feedback. Tailwind's `hover:` already applies only where there is a pointer that hovers. There is one focus ring, in `globals.css`; components do not draw their own.

## Header and footer

`CityHeader` and `CityFooter` in `components/city/chrome.tsx` serve every page except search, which has its own header, and for now the home and 404 pages, which still carry older copies. On a phone the header keeps the language and the way to a store, both in words; the theme moves to the footer. Its search button is outlined, so the page's own main action stays the strongest thing on screen. Use `<CityHeader search={false} />` where the page opens with its own search.

## Not here

Gradients, glows, glass, badges as decoration, small labels above headings, icons in tinted squares, stock or generated pictures, a second accent color.
