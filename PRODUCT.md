# Thriftly

Thriftly helps shoppers compare physical thrift and resale shops, then get directions. Public coverage is the independent registry in `data/stores-us.json` intersected with confirmed identities: a Google Place ID confirmed earlier (`data/google-place-ids.json`, carried through small source edits without new Google calls), or an OpenStreetMap shop of the same brand at the same place (`data/store-corroborations.json`, refreshed weekly for free). Either confirmation lapses when the listing's identity changes beyond that. A listing must represent public retail rather than an office, warehouse, or donation-only stop. Ambiguous matches are held for review. Temporary provider failures preserve confirmed identities.

The San Diego independent-store pilot adds a small curated selection of local operators, including nonprofits. Local operators may run more than one regional shop. National brands remain separate filter options. The pilot is not a complete directory of the city.

“Verified online” means a deliberate review of the operator's website for retail shopping, address, and local operation, recorded with source links and a check timestamp. It does not mean a visit, phone confirmation, verified stock, or guaranteed current hours. Imports and refreshes must preserve the original review date.

Search results, street addresses, and directions work independently of the map. Department filters use sourced statements about merchandise categories, never a promise of current inventory. Corrections enter a private moderation queue and cannot directly change public listings.

The Visit score blends neighborhood Census measures with historical walkability data. Walkability contributes 5% when available; the remainder is the neighborhood baseline. A missing neighborhood baseline leaves the composite unscored. Google ratings and reviews do not count toward the score; each store links out to its Google Maps page instead. The weighting is a documented heuristic, not an inventory or value prediction. There are no first-party shopper reviews or visit reports.

Google is the live source for matched names, addresses, positions, hours, status, phone, website, and ratings. Live responses remain in active-page memory only. Census and EPA calculations use independently sourced coordinates. Each screen has one Google map, and ratings load independently of the map library. Contractual compatibility of the blended formula remains unconfirmed.

## Interface

People bring two questions: is it open, and where is it. Every page answers them first, with two pictures drawn from our own list: the day bar (today's hours, with a line at the time now) and the dot map (every dot is a real store). Both always come with words. DESIGN.md describes the system and how to use it.

- **Order.** Store name, open status and hours, distance and address, then Directions. When neighbors share a name, the street or neighborhood stands out. The name links to the store's own page.
- **One step at a time.** A closed card or row holds only that. Phone, the full week, website, score breakdown, departments, sources and reporting are one tap away, behind a label that says what is inside. A warning or an unknown, such as "Hours not listed", is never hidden.
- **The Visit score is secondary.** It may appear as one small figure. Every live score opens its breakdown, and chain and independent filters stay distinguishable.
- **Open now** is worked out in the visitor's browser, never prerendered, and never claimed on a holiday.
- **Google.** Star ratings and counts, review topics, hours and photos sit in the page like any other fact about a store. There are no written reviews and no prominent links out to Google Maps. Google's own maps and panels keep their attribution. Directions is a main action.
- **Local shops.** A shop that is not part of a chain gets more visibility, free: it is listed as if it were a little closer, the distance shown is always the real one, and it carries its photo and the words "Local shop". Never green, never a pill.
- **Missing data.** Anything can be missing, and a photo can fail in the browser. A page never shows a broken picture, an empty box or a blank heading.
- **Look.** Geist, neutral light and dark surfaces, simple list rows, and one green for the main action and for "open".
