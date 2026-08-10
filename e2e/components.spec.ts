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

  test("filter panel: type chips and the dual rating-range slider", async ({ page }) => {
    const state = page.getByTestId("filter-state");
    await expect(state).toHaveText("1-10-all");

    await page.getByTestId("filter-section").getByRole("button", { name: "pastry" }).click();
    await expect(state).toHaveText("1-10-pastry");

    const filterSection = page.getByTestId("filter-section");
    const minHandle = filterSection.getByRole("slider", { name: "Minimum rating" });
    const maxHandle = filterSection.getByRole("slider", { name: "Maximum rating" });
    await expect(minHandle).toHaveAttribute("aria-valuenow", "1");
    await expect(maxHandle).toHaveAttribute("aria-valuenow", "10");

    await minHandle.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(state).toHaveText("4-10-pastry");

    await maxHandle.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(state).toHaveText("4-8-pastry");

    // Handles must clamp against each other, never cross.
    await minHandle.focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    await expect(state).toHaveText("8-8-pastry");
  });

  test("dragging a rating-range handle sets its value from pointer position", async ({ page }) => {
    const track = page.getByTestId("filter-section").getByTestId("rating-range-track");
    const box = (await track.boundingBox())!;
    const minHandle = page.getByTestId("filter-section").getByRole("slider", { name: "Minimum rating" });

    await minHandle.hover();
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
    await page.mouse.up();

    // Midpoint of a 1-10 track is 5.5, which rounds to 6.
    await expect(page.getByTestId("filter-state")).toHaveText(/^6-/);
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

  test("share target picker: personal, one club, multiple clubs, and all clubs", async ({ page }) => {
    const section = page.getByTestId("share-target-section");
    const summary = section.getByTestId("share-target-summary");

    // Default: nothing selected — My Map only (spec #entry-flow "share
    // target" default, personal-only).
    await expect(summary).toHaveText("Saved to your My Map only.");

    // One club.
    await section.getByRole("button", { name: "Club A" }).click();
    await expect(summary).toHaveText("Saved to My Map and shared to 1 club.");

    // Multiple clubs.
    await section.getByRole("button", { name: "Club B" }).click();
    await expect(summary).toHaveText("Saved to My Map and shared to 2 clubs.");

    // All clubs — deselecting one club here still leaves "all clubs
    // selected manually" indistinguishable from clicking the convenience
    // toggle, which is the point: both land in the same state.
    await section.getByRole("button", { name: "Club B" }).click();
    await section.getByRole("button", { name: "All clubs" }).click();
    await expect(summary).toHaveText("Saved to My Map and shared to 2 clubs.");

    // The convenience toggle flips to "Clear" once everything is selected,
    // and clicking it empties the selection back to My Map only.
    await section.getByRole("button", { name: "Clear" }).click();
    await expect(summary).toHaveText("Saved to your My Map only.");
  });

  test("period picker: presets, specific month, and custom range", async ({ page }) => {
    const section = page.getByTestId("period-section");
    const label = page.getByTestId("period-label");
    await expect(label).toHaveText("All time");

    await section.getByRole("button", { name: "This week" }).click();
    await expect(label).toHaveText("This week");

    await section.getByRole("button", { name: "Last month" }).click();
    await expect(label).toHaveText("Last month");

    await section.getByLabel("Specific month").fill("2026-03");
    await expect(label).toHaveText("March 2026");

    await section.getByLabel("From date").fill("2026-01-01");
    await section.getByLabel("To date").fill("2026-01-15");
    await expect(label).toHaveText("2026-01-01 – 2026-01-15");

    // Switching back to a preset after a custom range must fully replace it,
    // not merge with the leftover from/to.
    await section.getByRole("button", { name: "All time" }).click();
    await expect(label).toHaveText("All time");
  });
});
