import { expect, test } from "@playwright/test";

// Leaflet is SSR-unsafe and loaded through a client-only dynamic import.
// Nothing but a real browser proves that guard works and the map actually
// mounts. Tile images come from openstreetmap.org and may be unreachable in
// a sandboxed network — these assertions deliberately depend only on DOM
// Leaflet builds locally (markers are divIcons), not on tiles loading.
test.describe("map", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    // The map is the last section on the harness page; Leaflet positions
    // markers absolutely, so they stay out of the viewport (and unclickable)
    // until the map itself is scrolled into view.
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
  });

  test("Leaflet mounts without SSR errors", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
  });

  test("renders one bean marker per cafe", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    const markers = page.locator(".leaflet-marker-icon");
    await expect(markers).toHaveCount(3);
  });

  test("rated beans are filled and show their score; wishlist beans are hollow", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    const markers = page.locator(".leaflet-marker-icon");

    // Rated beans print their rounded average inside the bean.
    await expect(markers.filter({ hasText: "9" })).toHaveCount(1);
    await expect(markers.filter({ hasText: "2" })).toHaveCount(1);

    // The wishlist bean has no score, and is drawn as a dashed outline.
    const dashed = page.locator(".leaflet-marker-icon ellipse[stroke-dasharray]");
    await expect(dashed).toHaveCount(1);
    await expect(dashed).toHaveAttribute("fill", "none");
  });

  test("bean colour comes from the rating ramp", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    const high = page.locator(".leaflet-marker-icon").filter({ hasText: "9" }).locator("ellipse");
    const low = page.locator(".leaflet-marker-icon").filter({ hasText: "2" }).locator("ellipse");

    // 9 sits near moss, 2 near rust — different, and both filled.
    const highFill = await high.getAttribute("fill");
    const lowFill = await low.getAttribute("fill");
    expect(highFill).not.toBe(lowFill);
    expect(highFill).toMatch(/^rgb\(/);
    expect(lowFill).toMatch(/^rgb\(/);
  });

  test("opens a popup with entry details on click", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    await page.locator(".leaflet-marker-icon").filter({ hasText: "9" }).click();

    const popup = page.locator(".leaflet-popup");
    await expect(popup).toBeVisible();
    await expect(popup.getByText("High Rated Cafe")).toBeVisible();
    await expect(popup.getByText("Flat white")).toBeVisible();
    await expect(popup.getByRole("link", { name: "View" })).toHaveAttribute("href", "/cafes/cafe-high");
  });

  test("has an add-coffee action linking into the entry flow", async ({ page }) => {
    await expect(page.getByRole("link", { name: "Add coffee" })).toHaveAttribute("href", "/entries/new");
  });
});
