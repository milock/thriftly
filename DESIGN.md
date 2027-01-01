# Thriftly design system

What is built and how to use it. PRODUCT.md says what the product is for.

People bring two questions: is it open, and where is it. Words answer the first, and a map the second.

## Hours

`OpenToday` (`components/open-today.tsx`) says it in words: "Open until 9 PM". It brings its own status, so do not add another beside it. The prerendered page shows the usual hours; the browser then adds whether the store is open now. On a holiday it gives the usual hours and says they may differ. For a whole week, use the chart on the store page (`components/store-page/hours-chart.tsx`).

A client component that renders it needs the `ui` and `store` messages.

## The street map

`StreetMap` (`components/street-map.tsx`) is the one map on every page except search. Streets, water and place names are in the site's own greys (`lib/map-style.ts`), light and dark, so the pins are the only color. A pin is small and takes the color of the store's Thrift score. No numbers and no icons.

- `stores` are pins to tap: a tap shows the name, score and hours, with a link to the store's page.
- `dots` and `places` are for a state: thousands of stores to look at, and its towns to pick. `packDots` in `lib/map-dots.ts` makes the text for `dots`.
- It loads when it comes near the screen. `data-street-map` says `waiting`, `ready` or `failed`.
- `label` is the text equivalent. Keep the list beside it: the map never replaces it.
- Google's map on the search page uses the same greys and pins (`components/map/`).

## The country

`CountryMap` (`components/dot-map`) draws every store as a dot, with no tiles and no requests. Everywhere the country is drawn, on the home page, the city and chain directories and the empty search page, the dots pulse softly in their score colors every five seconds (`components/dot-map/country-light.tsx`). A pointer or a finger lights the dots under it and names the nearest big city, whose label turns green under the pointer. It stops for reduced motion, while typing, and out of sight.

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
| `duration-slow` 360ms | A map lighting |
| `ease-out`, `ease-in-out` | Entering or answering. Moving across the screen. |

Move only `transform` and `opacity`. No fade-in on scroll and nothing over 500ms. The home page's country is the one thing that moves by itself. The largest text or image never starts hidden. Reduced motion is handled in `globals.css` and shows the end state.

## Controls

Use `Button` or `buttonVariants()` from `components/ui/button.tsx`. One `brand` or `default` button per view; repeated row actions use `outline` or `ghost`. On a phone everything that can be tapped is 44px; `sm` keeps that tap area around a smaller button. Crowded map markers are the exception, with at least 24px, because the list beside them has the full-size links. Add `press` to a custom control for the shared feedback. Tailwind's `hover:` already applies only where there is a pointer that hovers. There is one focus ring, in `globals.css`; components do not draw their own.

## Header and footer

`CityHeader` and `CityFooter` in `components/city/chrome.tsx` serve every page except search, which has its own header, and for now the home and 404 pages, which still carry older copies. On a phone the header keeps the language and the way to a store, both in words; the theme moves to the footer. Its search button is outlined, so the page's own main action stays the strongest thing on screen. Use `<CityHeader search={false} />` where the page opens with its own search.

## Not here

Gradients, glows, glass, badges as decoration, small labels above headings, icons in tinted squares, stock or generated pictures, a second accent color.
