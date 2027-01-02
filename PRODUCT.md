# Thriftly

Thriftly helps shoppers compare physical thrift and resale shops, then get directions. The live site shows about 27,000 stores from a database of Google listings kept in private storage. Each build reads it, cleans up names and addresses, drops duplicates, closed stores and places that are not public shops, and keeps the addresses of pages that already exist. A build that cannot read the database fails, so the site never falls back to an older or smaller list. The smaller list in `data/stores-us.json` gives long-known stores their ids and stands in for the database in tests and on machines without access to it.

The San Diego independent-store pilot adds a small curated selection of local operators, including nonprofits. Local operators may run more than one regional shop. National brands remain separate filter options. The pilot is not a complete directory of the city.

“Verified online” means a deliberate review of the operator's website for retail shopping, address, and local operation, recorded with source links and a check timestamp. It does not mean a visit, phone confirmation, verified stock, or guaranteed current hours. Imports and refreshes must preserve the original review date.

Search results, street addresses, and directions work independently of the map. Department filters use sourced statements about merchandise categories, never a promise of current inventory. Corrections enter a private moderation queue and cannot directly change public listings.

**Which shops.** A listing under a resale heading is a shop. One under another heading, such as furniture or a charity, gets in only when its own text or its visitors say the goods are secondhand (`sellsSecondhand` in `lib/listing-database.ts`). Antique stores are their own kind (`lib/store-kind.ts`): city pages and search have a Thrift and an Antiques button, and the rankings leave antique stores out until they are chosen, because their titles say thrift stores.

The Thrift score runs from 0 to 100: ten parts, with shopper ratings at 30 points, what reviews mention at 20, range of goods and neighborhood at 10 each, and six smaller parts at 5 each. A few ratings pull less weight than many. A store with fewer than five ratings has no score, which means unknown and not bad, and it comes after the scored ones. Stores cannot pay for a higher score. It is a rule of thumb and does not predict stock or prices. Written reviews are never copied.

A store page loads nothing from Google. Its map comes from OpenFreeMap. The search page has the one Google map. Short store descriptions are written by an AI model from the listing's facts, checked by rules, and marked as such on the page.

## Interface

People bring two questions: is it open, and where is it. Every page answers them first: today's hours in plain words, and a street map in the site's own greys where every pin is a store in the color of its Thrift score. DESIGN.md describes the system and how to use it.

- **Order.** Store name, open status and hours, distance and address, then Directions. When neighbors share a name, the street or neighborhood stands out. The name links to the store's own page.
- **One step at a time.** A closed card or row holds only that. Phone, the full week, website, the parts of the score, departments and reporting are one tap away, behind a label that says what is inside. A warning or an unknown, such as "Hours not listed", is never hidden.
- **The Thrift score leads every list.** Lists are sorted by it, so each row carries it as a large colored tile. A tap shows its ten parts. Map pins take the same color.
- **Open now** is worked out in the visitor's browser, never prerendered, and never claimed on a holiday.
- **Google.** Star ratings and counts, review topics, hours and photos sit in the page like any other fact about a store. There are no written reviews and no prominent links out to Google Maps. The Google map keeps its attribution. Directions is a main action.
- **Local shops.** A shop that is not part of a chain gets more visibility, free: it is listed as if it were a little closer, the distance shown is always the real one, and it carries its photo and the words "Local shop". Never green, never a pill.
- **Missing data.** Anything can be missing, and a photo can fail in the browser. A page never shows a broken picture, an empty box or a blank heading.
- **Look.** Geist, neutral light and dark surfaces, simple list rows, and one green for the main action and for "open".
