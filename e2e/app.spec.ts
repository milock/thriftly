import { test, expect } from './test';
import { firstStore, gotoClientSearch, blockStoreDetails, storesResponse, photonReverseResponse } from "./fixtures";
import { mockGoogleMaps } from "./google-maps-fixture";

test.beforeEach(async ({ page }) => {
  await mockGoogleMaps(page);
  await blockStoreDetails(page);
  await page.route("**/api/stores**", (route) => route.fulfill({ json: storesResponse }));
  await page.route("**/api/enrich**", (route) => route.fulfill({ json: { enriched: {} } }));
  // Geocoding runs client-side against Photon (the user's own IP). Stub the
  // reverse call ("near {place}" label) and the typeahead/geocode endpoint.
  // Regex (not glob) so the cross-origin URL + query string matches reliably.
  await page.route(/photon\.komoot\.io\/reverse/, (route) =>
    route.fulfill({ json: photonReverseResponse }),
  );
  await page.route(/photon\.komoot\.io\/api/, (route) => route.fulfill({ json: { features: [] } }));
});

test("ranks stores by score and tells stores with one name apart", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByRole("button", { name: /thrift score 89.*show score details/i })).toBeVisible();
  // Three stores are called Goodwill, so the town is part of each name.
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Goodwill La Jolla", "Goodwill Pacific Beach", "Goodwill Clairemont"]);
  await expect(page.locator("[data-store-address]").first()).toHaveText("7631 Girard Avenue");
});

test("a card exposes actions when expanded", async ({ page }) => {
  await page.goto("/search");
  const best = page.locator('[data-store-card]', { hasText: "La Jolla" }).first();
  await best.locator("[data-store-toggle]").click();
  await expect(best.getByRole("link", { name: /directions/i })).toBeVisible();
  await expect(best.getByRole("link", { name: /sdgoodwill|website/i }))
    .toHaveAttribute("href", new URL(firstStore.website).href);
});

test("clicking an expanded card collapses it", async ({ page }) => {
  await page.goto("/search");
  const card = page.locator('[data-store-card]', { hasText: "La Jolla" }).first();
  await card.locator("[data-store-toggle]").click();
  await expect(card.getByRole("link", { name: /directions/i })).toBeVisible();
  await card.locator("[data-store-toggle]").click();
  await expect(card.getByRole("link", { name: /sdgoodwill|website/i })).toHaveCount(0);
  await expect(card.getByRole("link", { name: /directions/i })).toBeVisible();
});

test("shows the reverse-geocoded search area", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 stores near San Diego, CA");
});

test("a store's name leads to its page, and Back returns to the same place in the list", async ({ page }) => {
  await page.goto("/search?lat=32.7157&lon=-117.1611&radius=15&label=San+Diego");
  const cards = page.locator("[data-store-card]");
  await cards.nth(2).locator("[data-store-toggle]").click();
  // Some rows have no page, so count the names that lead somewhere.
  const name = page.locator("a[data-store-page]").nth(7);
  await name.scrollIntoViewIfNeeded();
  // Beside the map the list scrolls. On a phone the filters scroll with it, so the box around both does.
  const scrolled = () => page.locator("#search-list").evaluate(node => Math.round(Math.max(node.scrollTop, node.parentElement!.scrollTop)));
  const top = await scrolled();
  expect(top).toBeGreaterThan(0);
  const href = (await name.getAttribute("href"))!;
  await name.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.goBack();
  await expect(cards.nth(2).locator("[data-store-toggle]")).toHaveAttribute("aria-expanded", "true");
  await expect(cards.nth(2)).toHaveAttribute("data-selected", "true");
  await expect.poll(scrolled).toBe(top);
});

test("a control that removes itself hands the keyboard on to the results", async ({ page }) => {
  await page.goto("/search?lat=32.7157&lon=-117.1611&radius=15&label=San+Diego&minScore=40");
  const heading = page.getByRole("heading", { level: 1 });
  await page.getByRole("button", { name: "Remove filter: Score 40 or higher" }).press("Enter");
  await expect(heading).toBeFocused();
});

test("filters on a small phone leave room to read a store", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone layout only");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/es/search?lat=32.7157&lon=-117.1611&radius=15&label=San+Diego&minScore=40&brands=goodwill,independent");
  const card = page.locator("[data-store-card]").nth(1);
  await card.scrollIntoViewIfNeeded();
  // The count and the chips scroll away. The filter buttons do too on a screen this low.
  await expect(page.getByRole("heading", { level: 1 })).not.toBeInViewport();
  await expect(card.locator("a[data-store-page]")).toBeInViewport();
  await expect(card.getByRole("link", { name: /cómo llegar/i })).toBeInViewport();
});

test("the day bars draw once and stay still when the list is sorted", async ({ page }) => {
  await page.addInitScript(() => {
    const starts: string[] = [];
    Object.assign(window, { starts });
    document.addEventListener("animationstart", event => { if (/day-bar-left|enter/.test(event.animationName) && (event.target as Element).closest("#search-list")) starts.push(event.animationName); }, true);
  });
  await page.goto("/search?lat=32.7157&lon=-117.1611&radius=15&label=San+Diego");
  await expect(page.locator("[data-store-card]").first()).toBeVisible();
  await page.waitForTimeout(1500);
  await page.evaluate(() => { (window as unknown as { starts: string[] }).starts.length = 0; });
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Distance", exact: true }).click();
  await expect(page).toHaveURL(/sort=distance/);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { starts: string[] }).starts)).toEqual([]);
});

test("opening details leaves everything above them where it was", async ({ page }) => {
  await page.goto("/search?lat=32.7157&lon=-117.1611&radius=15&label=San+Diego");
  const cards = page.locator("[data-store-card]");
  await cards.nth(1).locator("[data-store-toggle]").scrollIntoViewIfNeeded();
  const place = () => cards.nth(1).locator("[data-store-toggle]").evaluate(node => Math.round(node.getBoundingClientRect().top));
  const before = await place();
  await cards.nth(1).locator("[data-store-toggle]").click();
  await expect(cards.nth(1).locator("[data-store-panel]")).toBeVisible();
  await page.waitForTimeout(400);
  expect(await place()).toBe(before);
});

test("without a location the page asks for one and offers cities", async ({ page, context }) => {
  await context.clearPermissions();
  await page.goto("/search");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where do you want to look?");
  await expect(page.getByRole("img", { name: /Map of the United States/ })).toBeVisible();
  await page.getByRole("link", { name: "San Diego, CA", exact: true }).click();
  await expect(page.locator("[data-store-card]").first()).toBeVisible();
});

test("selecting a non-top card expands its actions", async ({ page }) => {
  await page.goto("/search");
  const card = page.locator('[data-store-card]', { hasText: "Pacific Beach" }).first();
  await expect(card.getByRole("link", { name: /sdgoodwill|website/i })).toHaveCount(0);
  await card.locator("[data-store-toggle]").click();
  await expect(card.getByRole("link", { name: /sdgoodwill|website/i })).toBeVisible();
  await expect(card.getByRole("link", { name: /directions/i })).toBeVisible();
});

test("filters are reachable", async ({ page }) => {
  await page.goto("/search");
  // Filters start collapsed (desktop) / in a sheet (mobile); both open via the button.
  await page.getByRole("button", { name: /^filters$/i }).click();
  await expect(page.getByText(/search radius/i)).toBeVisible();
});

test("the sort control shows its label at rest, not the raw value", async ({ page }) => {
  await page.goto("/search");
  // The trigger must read "Thrift score" (the label), never the "score" slug.
  await expect(page.getByRole("combobox", { name: "Sort by" })).toContainText("Thrift score");
});

test("search mounts one map and one SDK instance", async ({ page, isMobile }) => {
  await page.goto("/search");
  if (isMobile) {
    await expect(page.locator("[data-google-map]")).toHaveCount(0);
    await page.getByRole("tab", { name: "Map", exact: true }).click();
  }
  await expect(page.locator("[data-google-map][data-state=ready]")).toHaveCount(1);
  await expect(page.locator("[data-google-map-canvas]")).toBeVisible();
  await expect(page.locator("[data-fixture-map-interaction]")).toHaveCount(1);
});

test("mobile exposes list and map tabs", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile layout only");
  await page.goto("/search");
  await expect(page.getByRole("tab", { name: /list/i })).toBeVisible();
  await expect(page.getByRole("tab", { name: /map/i })).toBeVisible();
});

test('restores a shared search location and radius', async ({page}) => {
  const search = page.waitForRequest(r => r.url().includes('/api/stores?lat=40.71&lon=-74.01&radius=10'));
  await gotoClientSearch(page, '/search?lat=40.71&lon=-74.01&radius=10&label=New%20York');
  await search;
  await expect(page).toHaveURL(/lat=40.71000.*lon=-74.01000.*radius=10/);
});

test('shows store addresses while neighborhood enrichment is unavailable', async ({page}) => {
  await page.route('**/api/enrich**', () => new Promise(() => {}));
  await page.goto('/search');
  await expect(page.locator('[data-store-card]').first()).toBeVisible();
  await expect(page.locator('[data-store-address]').first()).toHaveText('7631 Girard Avenue');
});


test('keyboard activation of a store action does not collapse its details', async ({page}) => {
  await page.context().route("https://www.google.com/maps/dir/**", route =>
    route.fulfill({ contentType: "text/html", body: "Directions fixture" }));
  await page.goto('/search');
  const card = page.locator('[data-store-card]', {hasText:'La Jolla'}).first();
  await card.locator('[data-store-toggle]').focus();
  await page.keyboard.press('Enter');
  const directions = card.getByRole('link',{name:/directions/i});
  await directions.focus();
  const popupPromise = page.waitForEvent('popup');
  await page.keyboard.press('Enter');
  const popup = await popupPromise; await popup.close();
  await expect(card.locator('[data-store-toggle]')).toHaveAttribute('aria-expanded','true');
});
test('shared filters survive hydration and can be cleared from an empty result', async ({page}) => {
  await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27&minScore=100&sort=distance');
  await expect(page.getByText('No stores match these filters')).toBeVisible();
  await page.getByRole('button',{name:'Reset filters', exact:true}).first().click();
  await expect(page.locator('[data-store-card]',{hasText:'La Jolla'})).toBeVisible();
  await expect(page).not.toHaveURL(/minScore=100/);
});
test('sorting by distance puts the closest store first and keeps each score', async ({page}) => {
  const sorted = structuredClone(storesResponse);
  sorted.stores[0].distanceMiles = 5;
  sorted.stores[1].distanceMiles = 1;
  await page.route('**/api/stores**',r=>r.fulfill({json:sorted}));
  await gotoClientSearch(page, '/search?lat=32.84&lon=-117.27&sort=distance');
  await expect(page.locator('[data-store-card]').first()).toContainText('Pacific Beach');
  await expect(page.locator('[data-store-card]',{hasText:'La Jolla'})).toContainText('Score 89');
  await expect(page.locator('[data-store-card]').first()).toContainText('Score 72');
});
test('unknown hours cannot silently hide the entire result set', async ({page}) => {
  const unknown = structuredClone(storesResponse);
  for(const store of unknown.stores) store.openingHours = '';
  await page.route('**/api/stores**',r=>r.fulfill({json:unknown}));
  await page.goto('/search');
  const open = page.getByRole('button',{name:'Open now',exact:true});
  await expect(open).toHaveAttribute('aria-disabled','true');
  // The control stays reachable, and pressing it says why it cannot help.
  await open.click({force:true});
  await expect(page.getByRole('status').filter({hasText: /hours are unavailable/i})).toBeVisible();
  await expect(open).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('[data-store-card]')).toHaveCount(3);
});


test("only the list scrolls, so the page never runs into blank space", async ({ page }) => {
  await gotoClientSearch(page, "/search?lat=32.84&lon=-117.27&radius=8");
  await expect(page.locator("[data-store-card]").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
});

test("map markers open a keyboard-accessible store and score breakdown", async ({ page, isMobile }) => {
  await gotoClientSearch(page, "/search?lat=32.84&lon=-117.27&radius=8");
  if (isMobile) await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator("[data-google-map][data-state=ready]");
  const marker = map.getByRole("button", { name: /Goodwill.*Girard.*Thrift score 89/i });
  await expect(marker).toBeVisible();
  // A marker takes taps over 44px. Where another store is closer than that, it stops there, so a tap never opens the wrong one.
  const areas = await map.locator("[data-map-marker]").evaluateAll(pins => pins.map(pin => { const { x, y, width, height } = pin.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2, width, height }; }));
  expect(areas.length).toBeGreaterThan(1);
  for (const [i, area] of areas.entries()) {
    const nearest = Math.min(...areas.filter((_, j) => j !== i).map(other => Math.max(Math.abs(other.x - area.x), Math.abs(other.y - area.y))));
    expect(Math.min(area.width, area.height)).toBeGreaterThanOrEqual(Math.max(24, Math.min(44, nearest) - 2));
  }
  await expect(map.getByRole("button", { name: "", exact: true })).toHaveCount(0);
  await marker.press("Enter");
  const popup = map.getByRole("dialog", { name: "Goodwill", exact: true });
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("link", { name: "Directions", exact: true }))
    .toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\//);
  const details = popup.getByRole("button", { name: /show score details/i });
  await details.click();
  const breakdown = page.getByRole("dialog", { name: "Thrift score", exact: true }).and(page.locator("[data-open]"));
  await expect(breakdown.getByText("Median household income", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Median household income", { exact: true })).toBeHidden();
  await expect(popup).toBeVisible();
  await popup.getByRole("button", { name: "Close", exact: true }).click();
  await expect(popup).toBeHidden();
  await expect(marker).toBeFocused();
  // Escape also works from the marker that owns the open store.
  await marker.press("Enter");
  await expect(popup).toBeFocused();
  await marker.focus();
  await page.keyboard.press("Escape");
  await expect(popup).toBeHidden();
  await expect(marker).toBeFocused();
});

test("cards and map popups link to the store and never look it up", async ({ page, isMobile }) => {
  const requests: string[] = [];
  await page.unroute("**/api/store-details**");
  await blockStoreDetails(page, url => requests.push(url));
  await gotoClientSearch(page, "/search?lat=32.84&lon=-117.27&radius=8");
  const first = page.locator("[data-store-card]").filter({ hasText: "Girard Avenue" });
  const path = "/stores/goodwill-7631-girard-avenue-la-jolla-ca";
  await expect(first.locator("a[data-store-page]")).toHaveAttribute("href", path);
  // The store page has the reviews. A row has no way out to them.
  await expect(first.locator("[data-google-reviews]")).toHaveCount(0);
  if (isMobile) await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator("[data-google-map][data-state=ready]");
  await map.getByRole("button", { name: /Goodwill.*Girard.*Thrift score/i }).press("Enter");
  const panel = map.getByRole("dialog", { name: "Goodwill", exact: true });
  await expect(panel.getByRole("link", { name: /Goodwill.*7631 Girard Avenue/ })).toHaveAttribute("href", /^\/stores\/goodwill-7631-girard-avenue-la-jolla-ca$/);
  // The panel stays on Thriftly: nothing in it leads to a Google listing.
  await expect(panel.locator('a[href*="/maps/search"]')).toHaveCount(0);
  expect(requests).toHaveLength(0);
});

test("a store uses the same score in the card, map and breakdown", async ({ page, isMobile }) => {
  await gotoClientSearch(page, "/search?lat=32.84&lon=-117.27&radius=8");
  const card = page.locator("[data-store-card]").filter({ hasText: "Girard Avenue" });
  const cardScore = card.getByRole("button", { name: /thrift score 89 out of 100.*show score details/i });
  await expect(cardScore).toBeVisible();
  await cardScore.click();
  const breakdown = page.getByRole("dialog", { name: "Thrift score", exact: true }).and(page.locator("[data-open]"));
  await expect(breakdown.locator("[data-score-total]")).toHaveAttribute("data-score-total", "89");
  await page.keyboard.press("Escape");
  await expect(breakdown).toHaveCount(0);

  if (isMobile) await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator("[data-google-map][data-state=ready]");
  const pin = map.getByRole("button", { name: /Goodwill.*Girard.*Thrift score 89 out of 100/i });
  // The marker carries the store's place in the list. Its score is in its name.
  await expect(pin).toHaveText("1");
  await pin.press("Enter");
  const popup = map.getByRole("dialog");
  await popup.getByRole("button", { name: /thrift score 89 out of 100.*show score details/i }).click();
  await expect(breakdown.locator("[data-score-total]")).toHaveAttribute("data-score-total", "89");
  await expect(breakdown.locator("[data-score-component=googleRatings]")).toHaveCount(0);
});

test("closely spaced stores all stay reachable, and numbers follow the list", async ({ page, isMobile }) => {
  const crowded = structuredClone(storesResponse);
  // The second store shares a building with the first.
  crowded.stores[1].location = { ...crowded.stores[0].location };
  await page.route("**/api/stores**", route => route.fulfill({ json: crowded }));
  await gotoClientSearch(page, "/search?lat=32.84&lon=-117.27&radius=8");
  if (isMobile) await page.getByRole("tab", { name: "Map", exact: true }).click();
  const map = page.locator("[data-google-map][data-state=ready]");
  await expect(map.locator('[data-map-marker="node/1"]')).toHaveAttribute("data-numbered", "true");
  const second = map.locator('[data-map-marker="node/2"]');
  await expect(second).not.toHaveAttribute("data-numbered", "true");
  await second.click();
  await expect(second).toHaveText("2");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(map.locator("[data-store-panel]")).toHaveAttribute("data-store-panel", "node/2");
});
