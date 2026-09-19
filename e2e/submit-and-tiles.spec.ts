import { expect, test } from "@playwright/test";

// One submit per tap (src/lib/use-submit-once.ts).
//
// The duplicate this fixes came from the old handlers clearing their saving
// flag *before* router.push. Since a client navigation returns immediately
// and the page keeps rendering until it completes, the user was left on the
// filled-in form with a live Save button for as long as the Map took to
// load — and tapping again, which is what you do when a button looks like it
// did nothing, wrote a second entry.
test.describe("submitting only ever creates one entry", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("submit-once-section").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("submit-once-calls")).toHaveText("0");
  });

  test("stays locked after a successful submit, through the navigation", async ({ page }) => {
    await page.getByTestId("submit-once-will-succeed").click();
    await page.getByTestId("submit-once-go").click();

    // Well past the stand-in action's 250ms — on the old code the button came
    // back here, which is the exact window the second tap landed in.
    await page.waitForTimeout(700);
    await expect(page.getByTestId("submit-once-busy")).toHaveText("busy");
    await expect(page.getByTestId("submit-once-go")).toBeDisabled();
    await expect(page.getByTestId("submit-once-calls")).toHaveText("1");
  });

  test("two taps in the same frame produce one submit", async ({ page }) => {
    await page.getByTestId("submit-once-will-succeed").click();

    // Both .click()s run in one task, before React can re-render and disable
    // the button — the race that state alone cannot close, and the reason
    // the guard is a ref. Playwright's own click would wait for actionability
    // and so could never reproduce it.
    await page.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>("[data-testid=submit-once-go]")!;
      button.click();
      button.click();
    });

    await page.waitForTimeout(700);
    await expect(page.getByTestId("submit-once-calls")).toHaveText("1");
  });

  test("unlocks after a failure, so a genuine retry is still possible", async ({ page }) => {
    await page.getByTestId("submit-once-will-fail").click();
    await page.getByTestId("submit-once-go").click();
    await expect(page.getByTestId("submit-once-go")).toBeEnabled({ timeout: 3000 });
    await expect(page.getByTestId("submit-once-busy")).toHaveText("idle");
    await expect(page.getByTestId("submit-once-calls")).toHaveText("1");

    // And a retry really does run again, rather than being swallowed.
    await page.getByTestId("submit-once-go").click();
    await expect(page.getByTestId("submit-once-calls")).toHaveText("2");
  });
});

// Basemap tiles (src/lib/map-tiles.ts). The app was on CARTO, which serves
// unauthenticated traffic an "API key required" tile — the map still drew,
// but every tile carried that message instead of a street.
test.describe("map tiles need no API key", () => {
  test("the real map requests tiles from OpenStreetMap, not CARTO", async ({ page }) => {
    const tileHosts = new Set<string>();
    page.on("request", (req) => {
      if (req.resourceType() === "image") tileHosts.add(new URL(req.url()).host);
    });

    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.locator(".leaflet-container")).toBeVisible();
    await expect(page.locator("img.leaflet-tile").first()).toBeAttached();

    const src = (await page.locator("img.leaflet-tile").first().getAttribute("src"))!;
    expect(src).toContain("tile.openstreetmap.org");
    expect(src).not.toContain("cartocdn");
    // A leftover {r} would resolve to "@2x" and 404 every tile on a phone.
    expect(src).not.toContain("@2x");

    expect([...tileHosts].some((h) => h.includes("cartocdn"))).toBe(false);
  });

  test("attribution credits OpenStreetMap, as the licence requires", async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    const attribution = page.locator(".leaflet-control-attribution").first();
    await expect(attribution).toContainText("OpenStreetMap");
    await expect(attribution).not.toContainText("CARTO");
  });
});
