import { expect, test } from './test';
import { blockStoreDetails, storesResponse } from "./fixtures";
import { mockGoogleMaps } from "./google-maps-fixture";

// The small notes behind an icon. Search rows open in place instead, so a directory page shows them.
const directory = "/independent-thrift-stores/san-diego-ca";

test.beforeEach(async ({ page }) => {
  await mockGoogleMaps(page);
  await blockStoreDetails(page);
  await page.route("**/api/stores**", route => route.fulfill({ json: storesResponse }));
  await page.route("**/api/enrich**", route => route.fulfill({ json: { enriched: {} } }));
});

test("keyboard focus previews listing provenance and Escape restores focus", async ({ page }) => {
  await page.goto(directory);
  const source = page.locator("li[data-store-id]").first().getByRole("button", { name: "Listing source and verification" });
  await source.focus();
  await expect(source).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(/^Source retrieved:/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(source).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText(/^Source retrieved:/)).toBeHidden();
  await expect(source).toBeFocused();
});

test("focus that arrives after Escape does not reopen the note", async ({ page }) => {
  await page.goto(directory);
  const source = page.locator("li[data-store-id]").first().getByRole("button", { name: "Listing source and verification" });
  await expect(source).toBeVisible();
  // A slow browser moves focus late.
  await page.evaluate(() => {
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (...args) { setTimeout(() => focus.apply(this, args), 100); };
  });
  await source.focus();
  await expect(page.getByText(/^Source retrieved:/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(700);
  await expect(source).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText(/^Source retrieved:/)).toBeHidden();
});

test("click pins a mouse-hover preview after the pointer leaves", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse hover is a desktop interaction");
  await page.goto(directory);
  const source = page.locator("li[data-store-id]").first().getByRole("button", { name: "Listing source and verification" });
  await expect(source).toBeVisible();
  await page.clock.install();
  await source.hover();
  await expect(source).toHaveAttribute("aria-expanded", "true");
  await source.click();
  await page.mouse.move(5, 5);
  await page.clock.runFor(450);
  await expect(page.getByText(/^Source retrieved:/)).toBeVisible();
  await source.click();
  await expect(page.getByText(/^Source retrieved:/)).toBeHidden();
});

test("the first mouse click from outside keeps listing provenance open", async ({ page, isMobile }) => {
  test.skip(isMobile, "mouse interaction only");
  await page.goto(directory);
  const source = page.locator("li[data-store-id]").first().getByRole("button", { name: "Listing source and verification" });
  await expect(source).toBeVisible();
  await page.clock.install();
  await page.mouse.move(5, 5);
  await source.click();
  await page.mouse.move(5, 5);
  await page.clock.runFor(450);
  await expect(source).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(/^Source retrieved:/)).toBeVisible();
});

test("visit evidence shows its source at once and Escape returns to its control", async ({ page }) => {
  await page.goto("/independent-thrift-stores/san-diego-ca");
  const store = page.locator("li[data-store-id]").filter({ hasText: "Father Joe's Villages Hillcrest Thrift Store" });
  const details = store.getByRole("button", { name: "Visit details", exact: true });
  await details.click();
  await expect(details).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(/Source checked:/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/Source checked:/)).toHaveCount(0);
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await expect(details).toBeFocused();
});
