import { expect, test } from './test';
import { blockStoreDetails, storesResponse } from "./fixtures";
import { mockGoogleMaps } from "./google-maps-fixture";

test.beforeEach(async ({ page }) => {
  await mockGoogleMaps(page);
  await blockStoreDetails(page);
  await page.route("**/api/stores**", route => route.fulfill({ json: storesResponse }));
  await page.route("**/api/enrich**", route => route.fulfill({ json: { enriched: {} } }));
});

test("one control on a city row shows its evidence, and nothing inside opens again", async ({ page }) => {
  await page.goto("/independent-thrift-stores/san-diego-ca");
  const store = page.locator("li[data-store-id]").filter({ hasText: "Father Joe's Villages Hillcrest Thrift Store" });
  await expect(store.getByText(/Source checked:/).first()).toBeHidden();
  await expect(store.locator("summary")).toHaveCount(1);
  await store.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(store.getByText(/Source checked:/).first()).toBeVisible();
  await expect(store.getByRole("link", { name: "Father Joe's Villages official website" })).toHaveAttribute("href", /^https:/);
  await page.keyboard.press("Enter");
  await expect(store.getByText(/Source checked:/).first()).toBeHidden();
  await expect(store.locator("summary")).toBeFocused();
});
