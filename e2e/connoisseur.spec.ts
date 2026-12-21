import { devices, expect, type Page, test } from "@playwright/test";

const HERE = { latitude: 51.4545, longitude: -2.5879 };

test.describe("club filter", () => {
  test("several clubs can be picked, and the row never grows", async ({ page }) => {
    await page.goto("/dev-harness");
    const section = page.getByTestId("club-filter-section");
    const value = page.getByTestId("club-filter-value");
    const row = section.getByRole("button", { name: "My Map" }).locator("..");
    const height = (await row.boundingBox())!.height;

    await section.getByRole("button", { name: "Select Coffee Club" }).click();
    const sos = section.getByRole("checkbox", { name: "SoS Coffee Club" });
    await sos.click();
    await expect(sos).toBeChecked();
    await expect(section.getByRole("button", { name: "Selected Clubs (1)" })).toBeVisible();

    // Still open, so a second club is one more tap.
    await section.getByRole("checkbox", { name: "Bristol Coffee Crew" }).click();
    await expect(section.getByRole("button", { name: "Selected Clubs (2)" })).toBeVisible();
    await expect(value).toHaveText("SoS Coffee Club,Bristol Coffee Crew");
    expect((await row.boundingBox())!.height).toBe(height);

    await page.getByRole("heading", { name: "Component harness" }).click();
    await expect(sos).toHaveCount(0);
    await expect(section.getByRole("button", { name: "Selected Clubs (2)" })).toBeVisible();

    await section.getByRole("button", { name: "All", exact: true }).click();
    await expect(value).toHaveText("all");
    await expect(section.getByRole("button", { name: "Select Coffee Club" })).toBeVisible();
  });
});

test.describe("touch", () => {
  const { viewport, hasTouch, isMobile, userAgent } = devices["iPhone 13"];
  test.use({ viewport, hasTouch, isMobile, userAgent });

  test("controls act on a tap and their text can't be selected", async ({ page }) => {
    await page.goto("/dev-harness");
    const section = page.getByTestId("club-filter-section");
    await section.getByRole("button", { name: "Select Coffee Club" }).tap();
    await section.getByRole("checkbox", { name: "SoS Coffee Club" }).tap();
    await expect(page.getByTestId("club-filter-value")).toHaveText("SoS Coffee Club");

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
    await expect.poll(() => zoom(page), { timeout: 2_000 }).toBe(18);
    await page.getByRole("button", { name: "Zoom back out" }).click();
    await expect.poll(() => zoom(page), { timeout: 10_000 }).toBe(before);
    await expect(page.getByRole("button", { name: "Zoom to my location" })).toBeVisible();
  });

  test("doesn't wait for a precise fix before moving", async ({ page }) => {
    await page.addInitScript(({ latitude, longitude }) => {
      navigator.geolocation.getCurrentPosition = (ok, _fail, options) => {
        const pos = { coords: { latitude, longitude } } as GeolocationPosition;
        setTimeout(() => ok(pos), options?.enableHighAccuracy ? 8000 : 50);
      };
    }, HERE);
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Zoom to my location" }).click();
    await expect.poll(() => zoom(page), { timeout: 2_000 }).toBe(18);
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
