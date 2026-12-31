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
    await expect(page.getByRole("heading", { name: /goodwill stores in california/i })).toBeVisible();
    const sd = page.getByRole("link", { name: /^san diego$/i });
    await expect(sd).toBeVisible();
    await expect(sd).toHaveAttribute("href", "/goodwill/san-diego-ca");
  });

  test("a precomputed city page renders its ranked stores", async ({ page }) => {
    await page.goto("/goodwill/san-diego-ca");
    await expect(
      page.getByRole("heading", { name: /goodwill stores in san diego, ca/i }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /mapped goodwill locations near san diego/i })).toBeVisible();
    // Stores come from committed precomputed data, so they're in the SSR HTML.
    await expect(page.getByRole("link", { name: /directions/i }).first()).toBeVisible();
    await expect(page.getByText(/we list no goodwill stores/i)).toHaveCount(0);
  });

  test("store rows lead with directions and hours, closest store first", async ({ page }) => {
    // Late in the evening before a holiday a row only says "Closed now", so the time is set.
    await page.clock.setFixedTime(new Date("2027-01-13T19:00:00Z"));
    await page.goto("/savers/phoenix-az");
    const cards = page.locator("li[data-store-id]");
    const card = cards.first();
    await expect(card.locator('[data-store-hours="listed"]')).toContainText(/\d (AM|PM)/);
    const top = async (locator: import("@playwright/test").Locator) => (await locator.boundingBox())!.y;
    // Directions sits beside the name. Hours follow, and everything else waits behind one control.
    const directions = await top(card.getByRole("link", { name: "Directions", exact: true }));
    expect(directions).toBeLessThan(await top(card.locator("[data-store-hours]")));
    await expect(card.locator("summary")).toHaveCount(1);
    await expect(card.getByText("Visit score")).toBeHidden();
    await card.locator("summary").click();
    await expect(card.getByText("Visit score")).toBeVisible();
    const miles = (await cards.getByText(/from the center/).allTextContents()).map(text => Number(text.match(/[\d.]+/)![0]));
    expect(miles).toEqual([...miles].sort((a, b) => a - b));
    expect(miles.length).toBeGreaterThan(1);
  });

  test("the landing page links into the hierarchy", async ({ page }) => {
    await page.goto("/");
    // The header and footer list the same places on every page. This checks the page itself.
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: /browse cities/i })).toHaveAttribute("href", "/thrift-stores");
    for (const brand of ["goodwill", "salvation-army", "savers", "buffalo-exchange"]) {
      await expect(main.locator(`a[href="/${brand}"]`)).toBeVisible();
    }
    await expect(main.getByRole("link", { name: /san diego, ca/i }).first()).toHaveAttribute(
      "href",
      "/thrift-stores/san-diego-ca",
    );
  });
});
