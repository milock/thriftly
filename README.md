<div align="center">

# Thriftly

**Compare thrift stores near you, see which are open, and get directions.**

[**thriftly.xyz**](https://www.thriftly.xyz)

<a href="https://www.thriftly.xyz"><img src="docs/launch.webp" width="960" alt="A map of 117 thrift stores near San Diego narrows to the 8 that are open now and score 80 or more, then becomes a ranked list"></a>

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_me_a_coffee-flanmorrison-FFDD00?logo=buymeacoffee&logoColor=000)](https://buymeacoffee.com/flanmorrison)

</div>

Thriftly lists about 27,000 thrift, resale and antique stores across the United States: Goodwill, Salvation Army, Savers / Value Village, Buffalo Exchange, Out of the Closet and more than 18,000 local shops. It is free, needs no account, and comes in English, Spanish, Simplified and Traditional Chinese, Filipino, Vietnamese and Arabic.

## What it does

- **Search** by ZIP code, address or current location, and compare stores by Thrift score or distance. Filter by chain, radius, thrift or antique, and what is open now.
- **Rankings** of the highest and lowest Thrift scores in the country or a state. Narrow them by city, neighborhood, chain or local shop, type of shop and number of ratings, or rank by one part of the score.
- **A page for every store**, with its hours, photo, ratings, what shoppers mention and what to expect. Neighborhoods, towns, cities, states and chains have pages too.
- **Closed stores** leave every list. If one had a page, the page stays and says so.
- **Corrections** from visitors go to a private queue and are reviewed by hand before anything changes.
- **Seven languages**, including Arabic with a right-to-left layout.
- **Readable by AI tools.** Add `.md` to a store page's address for a plain text copy. `/llms.txt` explains the site.

## New this week

Everything here went live between December 30, 2026 and January 1, 2027.

- **The full store list.** About 26,000 stores, up from about 2,500, with hours, photos, ratings and review topics. Local shops are marked, and closed stores are kept out of every list.
- **A new Thrift score** with nine parts on a bell curve. It now counts the neighborhood a store is in.
- **Rankings**, linked at the top of every page except search.
- **Pages for towns, states and neighborhoods**, next to the ones for cities and chains.
- **Store descriptions and photo descriptions**, written by a small Claude model from each listing and checked before they are published.
- **A new design** for every page, in light and dark, with street maps, country maps that pulse and answer the pointer and lighter search results.
- **Better search engine pages.** Titles lead with the store and its neighborhood. Stores have structured data, a `.md` copy and a place in the sitemap, and 20 big cities have a map picture.
- **Photos and Yelp.** Nine stores in ten now have a photo, and all of the 200 best do. Yelp ratings count in the star rating and the score of about 3,000 stores.
- **Upkeep.** Listings moved to private storage, Bing and others hear about changed pages after each release, and Dependabot groups its updates.

## The Thrift score

A number from 0 to 100 for comparing stores. It does not predict what is on the shelves.

| Part | Points | What it looks at |
| --- | :---: | --- |
| Shopper ratings | 30 | The average star rating, adjusted for how many people rated the store |
| What reviews mention | 20 | Praise and complaints in reviews |
| Range of goods | 15 | How many kinds of things the store is known for |
| Neighborhood | 10 | What people nearby may donate: home values, incomes, degrees and rents within three miles, from the U.S. Census |
| Staff | 5 | What reviews say about service |
| Few bad visits | 5 | How rare one and two star ratings are |
| How well known it is | 5 | How many people have rated it |
| Access and parking | 5 | Parking, entrances and other access |
| Opening hours | 5 | Days open each week, weekends and evenings |

Each part is graded against every other store, so scores follow a bell curve: half of all stores land between 58 and 71. A part we know nothing about counts as average. A store needs five ratings to get a score. The code is in `lib/store-score.ts`, and the site explains it at [/how-we-score](https://www.thriftly.xyz/how-we-score).

## How it works

```
 private storage                    each build                        the site
 store listings ─┐
 descriptions ───┼─▶ clean, match, score ─▶ data/site (not in git) ─▶ search and pages
 photo list ─────┘         │
                           └─ stops the build if the data is missing or too small
```

The build turns the listings into files that the site reads, so an ordinary search makes no outside calls. The listings are not in this repository. `data/stores-us.json` holds a smaller public list of about 2,500 stores, which keeps old page addresses working and is what you see when you run the project yourself.

| Source | Used for |
| --- | --- |
| Google Business listings | Names, addresses, hours, ratings, review topics, photos |
| Yelp | Star rating and number of reviews, where the store is there |
| [All The Places](https://www.alltheplaces.xyz/), the chains' own store finders and OpenStreetMap | The public list in this repository |
| U.S. Census Gazetteer | City positions |
| U.S. Census tracts and the American Community Survey | The neighborhood part of the score |
| [OpenFreeMap](https://openfreemap.org), from OpenStreetMap | The street maps on every page except search |
| Google Maps | The map on the search page |

The first pages of each kind are made with the site. The rest are made on their first visit and kept until the next release, which keeps a release quick.

## Run it

You need Node.js 24.

```bash
npm install
```

```bash
npm run dev
```

The site opens at http://localhost:3000. The public list is in the repository, so it works without any keys. Without a Google Maps key, the search page draws its own simple map with the stores in their real positions.

Put optional settings in `.env.local`, which git ignores:

| Setting | Needed for |
| --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | The map. Restrict this key to your own domains |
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
| `components/` | Interface parts. `ui/` has the basic controls, `street-map` is the map, `dot-map` draws the country |
| `lib/` | Logic without interface: scoring, hours, search, data loading, structured data |
| `data/` | The public store list and its evidence. Written by the scripts, not by hand |
| `messages/` | All text on the site, in seven languages |
| `scripts/` | Data jobs. Each file starts with how to run it |
| `public/maps/` | Map pictures of the 20 biggest cities, drawn by `scripts/draw-city-maps.mts` |
| `services/store-data/` | A small helper that lets our GitHub jobs reach private storage |
| `__tests__/`, `e2e/` | Unit and browser tests |

[DESIGN.md](DESIGN.md) describes the visual system, and [PRODUCT.md](PRODUCT.md) says what the product promises. Read the guides in `node_modules/next/dist/docs/` before using a Next.js feature: this version differs from older ones.

## Jobs that run by themselves

| Workflow | When | What it does |
| --- | --- | --- |
| Verify application | Every pull request and push to `main` | Runs all the checks above |
| Refresh thrift store data | Mondays | Rebuilds the store list and commits it |
| IndexNow | After a release | Tells Bing and other search engines which pages changed |
| Write store summaries | Started by hand | Writes short store descriptions, or a line about what each store photo shows, with a small Claude model |

If the weekly refresh fails, the last good data stays in place. Read the failed run, fix the source, and start the workflow again. `OVERPASS_URL` can point it to a private OpenStreetMap server.

## Releases

Vercel publishes every change that reaches `main`. `scripts/skip-build.sh` skips the build when only tests, documents, scripts, videos or workflows changed, and for Dependabot branches.

Each release costs money beyond its build: it starts with an empty page cache, and the search and AI crawlers that read the site next make every page again. Put several changes in one merge rather than releasing each. Pages and pictures made on a first visit go to Vercel's paid storage (ISR writes) unless they are served from its CDN cache, as `/og` and the translated store pages are. A preview makes only a few pages during its build (`lib/prerender.ts`).

Dependabot opens one combined pull request a month for routine updates. Security fixes come separately, as soon as they are published.

## Privacy and security

- No keys are stored in the repository. Server keys never reach the browser.
- Searched places are never sent to analytics. Previews, automated browsers and crawlers are not counted. Open any page with `?analytics=off` to leave your own browser out.
- A strict content security policy is set in `next.config.ts`.

## Known limits

- Yelp ratings cover only stores that a web search matched for certain, by address or phone number.
- The list is not complete. About one store in ten has no photo, and some have no listed hours.
- Hours can be out of date, and the site says "hours may differ" on holidays. Call before a long trip.
- Ratings and hours are as recent as the date at the bottom of a store's page.

## License

The code is under the [MIT License](LICENSE). Store and map data, and the Geist font, stay under the terms of their own sources.
