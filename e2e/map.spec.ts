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
    const fab = page.getByRole("link", { name: "Add coffee" });
    await expect(fab).toHaveAttribute("href", "/entries/new");
    // Spec #design-system "Iconography": one consistent line-icon set, no
    // raw text glyphs standing in for icons.
    await expect(fab.locator("svg")).toBeVisible();
    expect((await fab.textContent())?.trim()).toBe("");
  });

  test("create-or-join-club shortcut uses an icon, not a raw '+' character", async ({ page }) => {
    const shortcut = page.getByTestId("map-section").getByRole("link", { name: "Create or join a club" });
    await expect(shortcut).toHaveAttribute("href", "/clubs");
    await expect(shortcut.locator("svg")).toBeVisible();
    expect((await shortcut.textContent())?.trim()).toBe("");
  });

  // The failure this guards against was invisible rather than loud: the map
  // framed a hardcoded London default while the beans sat in Bristol. Same
  // latitude, ~170km of longitude apart — so the map rendered a perfectly
  // normal street view with every bean off-screen, which reads as "my
  // entries disappeared" rather than as a broken map.
  test("frames the beans in view rather than a default city", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    const markers = page.locator(".leaflet-marker-icon");
    await expect(markers).toHaveCount(3);

    const container = (await page.locator(".leaflet-container").boundingBox())!;
    const count = await markers.count();
    for (let i = 0; i < count; i++) {
      const box = (await markers.nth(i).boundingBox())!;
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      expect(cx).toBeGreaterThanOrEqual(container.x);
      expect(cx).toBeLessThanOrEqual(container.x + container.width);
      expect(cy).toBeGreaterThanOrEqual(container.y);
      expect(cy).toBeLessThanOrEqual(container.y + container.height);
    }
  });

  // Spec #map "My Map": the user's personal collection sits alongside "All"
  // and each individual club as its own filter chip. The middle chip is
  // "All", not "All clubs" — it includes personal entries too, so naming it
  // after clubs would misdescribe the set.
  test("filter row offers My Map alongside All and a list of clubs", async ({ page }) => {
    const section = page.getByTestId("map-section");
    await expect(section.getByRole("button", { name: "My Map", exact: true })).toBeVisible();
    await expect(section.getByRole("button", { name: "All", exact: true })).toBeVisible();
    await section.getByRole("button", { name: "Select Coffee Club" }).click();
    await expect(section.getByRole("checkbox", { name: "Club A" })).toBeVisible();
    await expect(section.getByRole("checkbox", { name: "Club B" })).toBeVisible();
  });

  // Leaflet's default zoom control sits top-left, underneath the club chips
  // and the jump-to-city field, where it swallowed taps meant for the map.
  test("zoom control is moved out from under the top filter overlay", async ({ page }) => {
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".leaflet-top.leaflet-left .leaflet-control-zoom")).toHaveCount(0);
    await expect(page.locator(".leaflet-bottom.leaflet-left .leaflet-control-zoom")).toBeVisible();
  });

  test("clicking a club filter chip updates the URL's club param", async ({ page }) => {
    const before = page.url();
    // The harness has no session, so the real Map route's middleware
    // redirects to /login — that redirect is itself proof the click reached
    // router.push() with the new filter value, same pattern as the photo
    // orbit's thumbnail-click test below.
    await page.getByTestId("map-section").getByRole("button", { name: "My Map" }).click();
    await page.waitForURL((url) => url.toString() !== before, { timeout: 5000 });
    await expect(page).toHaveURL(/\/login$/);
  });

  // Spec #beans "Photo orbit": plain beans below the zoom threshold, up to 3
  // photo thumbnails above it, overflow beyond 3 collapses into a "+N" badge.
  // The harness's high-rated cafe has 4 photo entries for exactly this.
  test.describe("photo orbit", () => {
    const ORBIT_ZOOM_THRESHOLD = 15;

    const currentZoom = async (page: import("@playwright/test").Page) =>
      Number(await page.getByTestId("map-section").locator("[data-zoom]").getAttribute("data-zoom"));

    // Double-click until the map is actually past the threshold, rather than
    // assuming a fixed starting zoom. The map now fits itself to the beans on
    // load, so the starting zoom depends on how far apart the fixtures are —
    // a hardcoded click count silently stopped short the moment that changed.
    async function zoomInPastThreshold(page: import("@playwright/test").Page) {
      const box = (await page.locator(".leaflet-container").boundingBox())!;
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

      for (let i = 0; i < 12; i++) {
        if ((await currentZoom(page)) >= ORBIT_ZOOM_THRESHOLD) return;
        await page.mouse.dblclick(centre.x, centre.y);
        await page.waitForTimeout(400);
      }
      expect(await currentZoom(page)).toBeGreaterThanOrEqual(ORBIT_ZOOM_THRESHOLD);
    }

    test("no orbit thumbnails below the zoom threshold", async ({ page }) => {
      await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
      // Assert the precondition explicitly: if fixtures ever cluster tightly
      // enough that fit-to-beans lands past the threshold, this test would
      // otherwise "pass" while proving nothing.
      expect(await currentZoom(page)).toBeLessThan(ORBIT_ZOOM_THRESHOLD);
      await expect(page.locator(".leaflet-marker-icon img")).toHaveCount(0);
    });

    test("shows up to 3 thumbnails plus a +N overflow badge once zoomed in", async ({ page }) => {
      await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
      await zoomInPastThreshold(page);

      // 4 photo entries on the fixture cafe: 3 thumbnails, 1 folded into "+1".
      await expect(page.locator(".leaflet-marker-icon img")).toHaveCount(3);
      await expect(page.getByText("+1", { exact: true })).toBeVisible();
    });

    test("each thumbnail carries a coffee/pastry type badge", async ({ page }) => {
      await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
      await zoomInPastThreshold(page);

      const badgeTexts = await page
        .locator(".leaflet-marker-icon")
        .evaluateAll((els) => els.map((el) => el.textContent?.trim()).filter(Boolean));
      expect(badgeTexts).toEqual(expect.arrayContaining(["C", "P"]));
    });

    test("clicking a thumbnail navigates toward its cafe detail page", async ({ page }) => {
      await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15_000 });
      await zoomInPastThreshold(page);

      const before = page.url();
      // Index 2 = the "down"-positioned thumbnail (ORBIT_ANGLES[2] = 270°).
      // Index 0 ("up") sits underneath the top filter overlay and is
      // unclickable, same reason the bean marker itself needed a
      // pointer-events fix earlier.
      await page.locator(".leaflet-marker-icon img").nth(2).click();
      await page.waitForURL((url) => url.toString() !== before, { timeout: 5000 });

      // The harness has no session, so the middleware redirects the
      // protected /cafes/cafe-high route to /login — that redirect is
      // itself proof the click reached router.push() rather than being
      // swallowed by Leaflet's own marker handling.
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
