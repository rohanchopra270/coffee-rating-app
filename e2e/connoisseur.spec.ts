import { devices, expect, type Page, test } from "@playwright/test";

const HERE = { latitude: 51.4545, longitude: -2.5879 };

test.describe("club filter", () => {
  test("clubs are chips while they fit, then fold into one list", async ({ page }) => {
    await page.goto("/dev-harness");
    const section = page.getByTestId("club-filter-section");
    const list = section.getByRole("combobox", { name: "Select Coffee Club" });

    await expect(section.getByRole("button", { name: "Club A" })).toBeVisible();
    await expect(list).toHaveCount(0);

    await section.getByRole("button", { name: "toggle many" }).click();
    await expect(list).toBeVisible();
    await expect(section.getByRole("button", { name: "SoS Coffee Club" })).toHaveCount(0);
    await expect(section.getByRole("button", { name: "My Map" })).toBeVisible();

    await list.selectOption("SoS Coffee Club");
    await expect(page.getByTestId("club-filter-value")).toHaveText("SoS Coffee Club");
    await section.getByRole("button", { name: "All", exact: true }).click();
    await expect(page.getByTestId("club-filter-value")).toHaveText("all");
    await expect(list).toHaveValue("");

    // Folding makes the visible row fit; it must not talk itself into unfolding.
    await expect(list).toBeVisible();
    await section.getByRole("button", { name: "toggle many" }).click();
    await expect(section.getByRole("button", { name: "Club A" })).toBeVisible();
  });
});

test.describe("touch", () => {
  const { viewport, hasTouch, isMobile, userAgent } = devices["iPhone 13"];
  test.use({ viewport, hasTouch, isMobile, userAgent });

  test("controls act on a tap and their text can't be selected", async ({ page }) => {
    await page.goto("/dev-harness");
    const chip = page.getByTestId("club-filter-section").getByRole("button", { name: "Club B" });
    await chip.tap();
    await expect(page.getByTestId("club-filter-value")).toHaveText("Club B");

    const selectable = await page
      .locator("button, select, a, label")
      .evaluateAll((els) => els.filter((el) => getComputedStyle(el).userSelect !== "none").length);
    expect(selectable).toBe(0);
  });
});

test.describe("locate button", () => {
  const zoom = async (page: Page) =>
    Number(await page.getByTestId("map-section").locator("[data-zoom]").getAttribute("data-zoom"));

  test("zooms to you, then back out", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation(HERE);
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    const before = await zoom(page);

    await page.getByRole("button", { name: "Zoom to my location" }).click();
    await expect.poll(() => zoom(page), { timeout: 10_000 }).toBe(18);
    await page.getByRole("button", { name: "Zoom back out" }).click();
    await expect.poll(() => zoom(page), { timeout: 10_000 }).toBe(before);
    await expect(page.getByRole("button", { name: "Zoom to my location" })).toBeVisible();
  });

  test("says so when location is blocked", async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Zoom to my location" }).click();
    await expect(page.getByText(/Location is off/)).toBeVisible();
  });
});

test("an entry can be given a new location by dropping a pin, or left alone", async ({ page }) => {
  await page.goto("/dev-harness");
  const section = page.getByTestId("edit-entry-section");
  await section.getByRole("button", { name: "Change location" }).click();
  await section.getByRole("button", { name: /Drop a pin manually/ }).click();
  const map = section.locator(".leaflet-container");
  await expect(map).toBeVisible({ timeout: 15_000 });
  await map.click();
  await section.getByRole("button", { name: "Use this location" }).click();

  // A dropped pin has no name yet, and saving without one is caught.
  await section.getByRole("button", { name: "Save changes" }).click();
  await expect(section.getByText("Give the new location a cafe name.")).toBeVisible();
  await section.getByRole("textbox", { name: "Cafe name" }).fill("Right Cafe");
  await expect(section.getByText(/Moves\s+from Wrong Cafe when you save/)).toBeVisible();

  await section.getByRole("button", { name: "Undo" }).click();
  await expect(section.getByText("Wrong Cafe", { exact: true })).toBeVisible();
});
