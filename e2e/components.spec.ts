import { expect, test } from "@playwright/test";

test.describe("component harness", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
  });

  test("avatar fallback renders initials on a rating-ramp colour", async ({ page }) => {
    const RAMP = ["rgb(193, 67, 47)", "rgb(199, 122, 42)", "rgb(168, 149, 44)", "rgb(94, 138, 62)"];

    const full = page.getByTestId("avatar-initials").locator("div");
    await expect(full).toHaveText("RC");
    expect(RAMP).toContain(await full.evaluate((el) => getComputedStyle(el).backgroundColor));

    await expect(page.getByTestId("avatar-single-name").locator("div")).toHaveText("SA");
    await expect(page.getByTestId("avatar-blank-name").locator("div")).toHaveText("?");
  });

  test("chips toggle active state", async ({ page }) => {
    const active = page.getByTestId("chip-active");
    await expect(active).toHaveText("all");
    await page.getByTestId("chip-section").getByRole("button", { name: "club-b" }).click();
    await expect(active).toHaveText("club-b");
  });

  test("filter panel updates rating range and type", async ({ page }) => {
    const state = page.getByTestId("filter-state");
    await expect(state).toHaveText("1-10-all");

    await page.getByTestId("filter-section").getByRole("button", { name: "pastry" }).click();
    await expect(state).toHaveText("1-10-pastry");

    const sliders = page.getByTestId("filter-section").locator('input[type="range"]');
    await sliders.first().fill("4");
    await expect(state).toHaveText("4-10-pastry");
  });

  test("feed items render rating, attribution and relative time", async ({ page }) => {
    const feed = page.getByTestId("feed-section");
    await expect(feed.getByText("High Rated Cafe")).toBeVisible();
    await expect(feed.getByText("Flat white")).toBeVisible();
    await expect(feed.getByText("Nutty, balanced, very good crema.")).toBeVisible();
    await expect(feed.getByText("Rohan Chopra")).toBeVisible();
    await expect(feed.getByText("3h ago")).toBeVisible();

    // Wishlist items are visually lighter — no rating badge, per spec #feed.
    await expect(feed.getByText("added")).toBeVisible();
    await expect(feed.getByText("recommended by Sam")).toBeVisible();
    await expect(feed.getByText("2d ago")).toBeVisible();
  });

  test("feed items link through to cafe detail", async ({ page }) => {
    const link = page.getByTestId("feed-section").getByRole("link").first();
    await expect(link).toHaveAttribute("href", "/cafes/cafe-high");
  });
});
