import { test, expect } from './test';
import {blockStoreDetails} from "./fixtures";

test.beforeEach(async ({page}) => { await blockStoreDetails(page); });

// The /goodwill hub and state pages are static (no upstream API calls), so these are hermetic.
test.describe("local SEO hierarchy", () => {
  test("the hub lists states and links to state pages", async ({ page }) => {
    await page.goto("/goodwill");
    await expect(page.getByRole("heading", { name: /goodwill stores by state/i })).toBeVisible();
    const ca = page.getByRole("link", { name: /^california$/i });
    await expect(ca).toBeVisible();
    await expect(ca).toHaveAttribute("href", "/goodwill/state/california");
  });

  test("a state page lists its cities", async ({ page }) => {
    await page.goto("/goodwill/state/california");
    await expect(page.getByRole("heading", { level: 1, name: /goodwill stores in california/i })).toBeVisible();
    const sd = page.getByRole("link", { name: /^san diego$/i });
    await expect(sd).toBeVisible();
    await expect(sd).toHaveAttribute("href", "/goodwill/san-diego-ca");
  });

  test("a precomputed city page renders its ranked stores", async ({ page }) => {
    await page.goto("/goodwill/san-diego-ca");
    await expect(
      page.getByRole("heading", { name: /goodwill stores in san diego, ca/i }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /goodwill stores near san diego/i })).toBeVisible();
    // Stores come from committed precomputed data, so they're in the SSR HTML.
    await expect(page.getByRole("link", { name: /directions/i }).first()).toBeVisible();
    await expect(page.getByText(/we list no goodwill stores/i)).toHaveCount(0);
  });

  test("store rows lead with the score, directions and hours, best score first", async ({ page, isMobile }) => {
    // Late in the evening before a holiday a row only says "Closed now", so the time is set.
    await page.clock.setFixedTime(new Date("2027-01-13T19:00:00Z"));
    await page.goto("/savers/phoenix-az");
    const cards = page.locator("li[data-store-id]");
    const card = cards.first();
    await expect(card.locator('[data-store-hours="listed"]')).toContainText(/\d (AM|PM)/);
    const top = async (locator: import("@playwright/test").Locator) => (await locator.boundingBox())!.y;
    // Directions sits beside the name. On a phone it follows the hours, next to Call, so the name keeps the
    // full width. Everything else waits behind one control below.
    const directions = await top(card.getByRole("link", { name: "Directions", exact: true }));
    const hours = await top(card.locator("[data-store-hours]"));
    if (isMobile) {
      expect(directions).toBeGreaterThan(hours);
      expect(await top(card.locator("[data-store-phone]").first())).toBe(directions);
    } else expect(directions).toBeLessThan(hours);
    expect(directions).toBeLessThan(await top(card.locator("summary")));
    await expect(card.locator("summary")).toHaveCount(1);
    await expect(card.getByText("Shopper ratings")).toBeHidden();
    await card.locator("summary").click();
    await expect(card.getByText("Shopper ratings")).toBeVisible();
    const scores = await cards.locator("[data-score]").evaluateAll(tiles => tiles.map(tile => Number(tile.getAttribute("data-score")) || 0));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.length).toBeGreaterThan(1);
  });

  test("Back from a store returns to the same filtered list, open row and place", async ({ page, isMobile }) => {
    await page.clock.setFixedTime(new Date("2027-01-13T19:00:00Z"));
    await page.goto("/goodwill/san-diego-ca");
    const sundays = page.getByRole("button", { name: /^Open Sundays/ });
    await sundays.click();
    await expect(sundays).toHaveAttribute("aria-pressed", "true");
    const rows = page.locator("li[data-store-id]:not([hidden])");
    const shown = await rows.count();
    // A marker's link adds a history entry, which has to carry the filter as well.
    if (!isMobile) await page.locator(".map-pin:not([data-dim])").last().click();
    const row = rows.nth(2);
    await row.locator("summary").click();
    await expect(row.locator("details")).toHaveAttribute("open", "");
    await row.locator("a[data-store-page]").scrollIntoViewIfNeeded();
    const place = await page.evaluate(() => window.scrollY);
    await row.locator("a[data-store-page]").click();
    await expect(page).toHaveURL(/\/stores\//);
    await page.goBack();
    await expect(sundays).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(shown);
    await expect(row.locator("details")).toHaveAttribute("open", "");
    await expect.poll(async () => Math.abs(await page.evaluate(() => window.scrollY) - place)).toBeLessThan(3);
  });

  test("the landing page links into the hierarchy", async ({ page }) => {
    await page.goto("/");
    // The header and footer list the same places on every page. This checks the page itself.
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: /all \d+ cities/i })).toHaveAttribute("href", "/thrift-stores");
    for (const brand of ["goodwill", "salvation-army", "savers", "buffalo-exchange", "out-of-the-closet"]) {
      await expect(main.locator(`a[href="/${brand}"]`)).toBeVisible();
    }
    await expect(main.getByRole("link", { name: /san diego, ca/i }).first()).toHaveAttribute(
      "href",
      "/thrift-stores/san-diego-ca",
    );
  });
});
