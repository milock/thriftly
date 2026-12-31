<div align="center">

# Thriftly

**Compare thrift stores near you, see which are open, and get directions.**

[**thriftly.xyz**](https://www.thriftly.xyz)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_me_a_coffee-flanmorrison-FFDD00?logo=buymeacoffee&logoColor=000)](https://buymeacoffee.com/flanmorrison)

</div>

Thriftly lists about 2,500 thrift and resale stores across the United States: Goodwill, Salvation Army, Savers / Value Village, Buffalo Exchange, Out of the Closet, and a hand-checked set of independent shops in San Diego. It is free, needs no account, and comes in English, Spanish, Simplified and Traditional Chinese, Filipino, Vietnamese and Arabic.

## What it does

- **Search** by ZIP code, address or current location, and compare stores by distance or Visit score. Filter by chain, radius and what is open now.
- **Pages for cities, states, chains and single stores**, rendered ahead of time. Stores with listed hours have their own page.
- **Closed stores** leave every list. If one had a page, the page stays and says so.
- **Corrections** from visitors go to a private queue and are reviewed by hand before anything changes.
- **Seven languages**, including Arabic with a right-to-left layout.
- **Readable by AI tools.** Add `.md` to a store page's address for a plain text copy. `/llms.txt` explains the site.

## The Visit score

The score is a rule of thumb for comparing stores. It does not predict what is on the shelves.

Its base is the neighborhood: the census tracts within 3 miles of the store, weighted by population and by closeness.

| Measure | Weight in the base | Range scored |
| --- | :---: | --- |
| Median home value | 40% | $100,000 to $1.5 million, on a log scale |
| Median household income | 35% | $25,000 to $200,000 |
| Adults with a bachelor's degree | 15% | 0% to 70% |
| Median rent | 10% | $700 to $3,000 |

Walkability adds 5% where the EPA has a figure for the place. Without census data a store has no score. The weights are in `lib/reference-ranges.ts` and `lib/visit-score.ts`, and the site explains them at [/how-we-score](https://www.thriftly.xyz/how-we-score).

## How it works

```
 weekly GitHub Action                         the site
 store sources ─┐
 census figures ─┼─▶ match, check, score ─▶ data/*.json ─▶ search and pages
 walkability ───┘         │
                          └─ fails safely: a source that breaks keeps its last good records
```

The list of stores is a file in this repository, so an ordinary search makes no outside calls. A listing is public only when a second source confirms it: a known Google Place ID, or an OpenStreetMap shop of the same brand at the same place. [PRODUCT.md](PRODUCT.md) has the full rules.

| Source | Used for |
| --- | --- |
| [All The Places](https://www.alltheplaces.xyz/) and the chains' own store finders | Names, addresses, hours, phone numbers |
| OpenStreetMap | Confirming listings, filling in some hours |
| U.S. Census ACS and Gazetteer | Neighborhood figures, tract and city positions |
| EPA National Walkability Index | Walkability |
| Google Maps | The map on the search page and the optional live details |

A larger database of about 26,000 stores is being prepared. It is kept in private storage, not in this repository, and only the example pages under `/stores/examples/` show what it adds.

## Run it

You need Node.js 24.

```bash
npm install
```

```bash
npm run dev
```

The site opens at http://localhost:3000. The data is in the repository, so it works without any keys. Without a Google Maps key, the search page draws its own simple map with the stores in their real positions.

Put optional settings in `.env.local`, which git ignores:

| Setting | Needed for |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | The map. Restrict this key to your own domains |
| `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACES_ENABLED` | Live store details from Google |
| `BLOB_READ_WRITE_TOKEN`, `REPORTS_ADMIN_TOKEN` | Storing and reviewing visitors' corrections |
| `CRON_SECRET` | The daily cleanup of temporary files |
| `CENSUS_API_KEY` | Rebuilding the store data |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics. Set it for production only |

## Check your changes

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run test:e2e` | Browser tests on a production build, in Chromium, Firefox and Safari |
| `npm run audit:seo` | Checks titles, links and structured data on the built pages |

GitHub runs all of them on every pull request. Browser tests use a stand-in for Google Maps, so they need no key.

## Find your way around

| Folder | Contents |
| --- | --- |
| `app/` | Pages, API routes, sitemaps and preview images |
| `components/` | Interface parts. `ui/` has the basic controls, `day-bar` and `dot-map` draw hours and places |
| `lib/` | Logic without interface: scoring, hours, search, data loading, structured data |
| `data/` | The store list and its evidence. Written by the scripts, not by hand |
| `messages/` | All text on the site, in seven languages |
| `scripts/` | Data jobs. Each file starts with how to run it |
| `services/store-data/` | A small helper that lets our GitHub jobs reach private storage |
| `__tests__/`, `e2e/` | Unit and browser tests |

[DESIGN.md](DESIGN.md) describes the visual system, and [PRODUCT.md](PRODUCT.md) says what the product promises. Read the guides in `node_modules/next/dist/docs/` before using a Next.js feature: this version differs from older ones.

## Jobs that run by themselves

| Workflow | When | What it does |
| --- | --- | --- |
| Verify application | Every pull request and push to `main` | Runs all the checks above |
| Refresh thrift store data | Mondays | Rebuilds the store list and commits it |
| IndexNow | After a release | Tells Bing and other search engines which pages changed |
| Write store summaries | Started by hand | Writes short store descriptions with a small Claude model |

If the weekly refresh fails, the last good data stays in place. Read the failed run, fix the source, and start the workflow again. `OVERPASS_URL` can point it to a private OpenStreetMap server.

## Releases

Vercel publishes every change that reaches `main`. `scripts/skip-build.sh` skips the build when only tests, documents, scripts or workflows changed, and for Dependabot branches.

Dependabot opens one combined pull request a month for routine updates. Security fixes come separately, as soon as they are published.

## Privacy and security

- No keys are stored in the repository. Server keys never reach the browser.
- Searched places are never sent to analytics. Previews, automated browsers and crawlers are not counted. Open any page with `?analytics=off` to leave your own browser out.
- A strict content security policy is set in `next.config.ts`.

## Known limits

- The list is not complete, and hours are known for about a third of the stores.
- Hours can be out of date, and the site says "hours may differ" on holidays. Call before a long trip.
- Census figures describe a neighborhood, not a store.
