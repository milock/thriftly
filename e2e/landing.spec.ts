import { test, expect } from './test';
import { blockStoreDetails, photonReverseResponse } from "./fixtures";
import { mockGoogleMaps } from "./google-maps-fixture";

const place = { features: [{ geometry: { coordinates: [-117.0757, 32.7497] }, properties: { postcode: "92115", city: "San Diego", state: "California", countrycode: "US" } }] };

test.describe("landing page", () => {
  test.beforeEach(async ({ page }) => {
    await mockGoogleMaps(page);
    await blockStoreDetails(page);
    await page.route(/photon\.komoot\.io\/api/, route => route.fulfill({ json: place }));
    await page.route(/photon\.komoot\.io\/reverse/, route => route.fulfill({ json: photonReverseResponse }));
  });

  test("shows the hero, the map and a short account of the score", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: /find thrift stores near you/i })).toBeVisible();
    // The picture carries its number in words.
    await expect(page.getByRole("img", { name: /united states.*[\d,]{5,} thrift and resale stores/i })).toBeVisible();
    const score = page.locator("#how-it-works");
    await expect(score.getByRole("heading", { name: /how the thrift score works/i })).toBeVisible();
    // Every part of the score is named with its share, and the full method is one step away.
    await expect(score.getByRole("listitem")).toHaveCount(10);
    await expect(score.getByText(/shopper ratings/i)).toBeVisible();
    await expect(score.getByText(/^30/).first()).toBeVisible();
    await expect(score.getByRole("link", { name: /more about the score/i })).toHaveAttribute("href", "/how-we-score");
  });

  test("a ZIP code typed in the hero opens the results for it", async ({ page }) => {
    await page.goto("/");
    const field = page.getByRole("main").getByRole("combobox");
    await field.fill("92115");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/search\?lat=32\.74970&lon=-117\.07570/);
    await expect(page.locator("[data-store-card]").first()).toBeVisible();
  });

  test("a suggestion opens the results in the page's language", async ({ page }) => {
    await page.goto("/es");
    await page.getByRole("main").getByRole("combobox").fill("92115");
    await page.getByRole("option", { name: /92115/ }).click();
    await expect(page).toHaveURL(/\/es\/search\?lat=32\.74970&lon=-117\.07570/);
  });

  test("my location opens the results around the visitor", async ({ page, context }) => {
    await context.setGeolocation({ latitude: 32.7157, longitude: -117.1611 });
    await page.goto("/");
    await page.getByRole("button", { name: /use my location/i }).click();
    await expect(page).toHaveURL(/\/search\?lat=32\.71570&lon=-117\.16110/);
  });

  test("the map link launches the app", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name: "Open map", exact: true }).click();
    // /search mirrors its state into the URL (shareable), so allow query params.
    await expect(page).toHaveURL(/\/search(\?|$)/);
  });

  test("local shops link to their pages and give directions", async ({ page }) => {
    await page.goto("/");
    const shops = page.locator("[data-home-local] > li");
    expect(await shops.count()).toBeGreaterThan(0);
    await expect(shops.first().getByRole("heading").getByRole("link")).toHaveAttribute("href", /^\/stores\//);
    await expect(shops.first().getByRole("link", { name: /^directions/i })).toHaveAttribute("href", /google\.com\/maps\/dir/);
  });
});
