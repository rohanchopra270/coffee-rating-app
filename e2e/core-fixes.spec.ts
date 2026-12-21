import { expect, test } from "@playwright/test";

// Long-press to drop a bean (src/app/map/map-view.tsx LongPressToDropBean).
//
// The gesture used to ride on Leaflet's `contextmenu` alone, whose touch
// implementation is gated to mobile Safari — so on most devices there was no
// handler at all and the browser's own text-selection took the press
// instead. These drive the real MapView through dev-harness.
test.describe("long-press to drop a bean", () => {
  // Somewhere over open map, clear of the bean markers, the zoom control
  // (bottom-left) and the filter chrome (top).
  const SPOT = { x: 520, y: 260 };

  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.locator(".leaflet-container")).toBeVisible();
  });

  test("holding the map opens the entry flow at the pressed coordinates", async ({ page }) => {
    // Asserted on the outgoing request rather than the landing URL: the
    // harness browser has no session, so middleware bounces /entries/new
    // straight on to /login. Where it settles is an auth detail; what this
    // test is about is that the press asked for the entry flow at the point
    // under the finger.
    const request = page.waitForRequest((req) => req.url().includes("/entries/new"));

    await page.mouse.move(SPOT.x, SPOT.y);
    await page.mouse.down();
    // Longer than LONG_PRESS_MS (500).
    await page.waitForTimeout(750);
    await page.mouse.up();

    const url = new URL((await request).url());
    const lat = Number(url.searchParams.get("lat"));
    const lng = Number(url.searchParams.get("lng"));
    expect(Number.isFinite(lat)).toBe(true);
    expect(Number.isFinite(lng)).toBe(true);
    // Bristol, where the harness fixtures sit — not a NaN or a zeroed default.
    expect(lat).toBeGreaterThan(50);
    expect(lat).toBeLessThan(53);
    expect(lng).toBeLessThan(0);
  });

  test("a held press shows the feedback ring, so the gesture isn't invisible", async ({ page }) => {
    await page.mouse.move(SPOT.x, SPOT.y);
    await page.mouse.down();
    await expect(page.locator(".long-press-ring")).toBeVisible();
    await page.mouse.up();
    await expect(page.locator(".long-press-ring")).toHaveCount(0);
  });

  test("a quick tap does not drop a bean", async ({ page }) => {
    await page.mouse.click(SPOT.x, SPOT.y);
    await page.waitForTimeout(800);
    expect(page.url()).toContain("/dev-harness");
  });

  test("dragging past the tolerance pans instead of dropping", async ({ page }) => {
    await page.mouse.move(SPOT.x, SPOT.y);
    await page.mouse.down();
    await page.waitForTimeout(150);
    // Well beyond LONG_PRESS_TOLERANCE_PX (12).
    await page.mouse.move(SPOT.x + 90, SPOT.y + 40, { steps: 8 });
    await page.waitForTimeout(650);
    await page.mouse.up();

    expect(page.url()).toContain("/dev-harness");
    await expect(page.locator(".long-press-ring")).toHaveCount(0);
  });

  test("the map surface is not text-selectable, which is what stole the press on iOS", async ({ page }) => {
    const userSelect = await page
      .locator(".leaflet-container")
      .evaluate((el) => getComputedStyle(el).webkitUserSelect || getComputedStyle(el).userSelect);
    expect(userSelect).toBe("none");
  });

  test("the drop hint is shown on a phone-sized viewport, not just desktop", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dev-harness");
    await page.getByTestId("map-section").scrollIntoViewIfNeeded();
    await expect(page.getByText("Hold to drop a bean")).toBeVisible();
  });
});

// Nearby quick-pick panel (src/app/entries/new/nearby-panel.tsx). Every
// outcome has to be individually legible — the previous build rendered
// nothing for denied, failed and empty alike.
test.describe("nearby cafe panel", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("nearby-section").scrollIntoViewIfNeeded();
  });

  test("lists cafes nearest-first with their distance and address", async ({ page }) => {
    await page.getByTestId("nearby-state-ready").click();
    const panel = page.getByTestId("nearby-panel");
    await expect(panel.getByRole("button", { name: /Café Kino/ })).toBeVisible();
    await expect(panel.getByText("108 Stokes Croft, Bristol")).toBeVisible();
    await expect(panel.getByText("42m")).toBeVisible();
    // Over a kilometre switches unit rather than printing four digits.
    await expect(panel.getByText("1.2km")).toBeVisible();
  });

  test("picking a cafe reports it back to the wizard", async ({ page }) => {
    await page.getByTestId("nearby-state-ready").click();
    await page.getByTestId("nearby-panel").getByRole("button", { name: /Café Kino/ }).click();
    await expect(page.getByTestId("nearby-picked")).toHaveText("Café Kino");
  });

  test("each failure says which failure it was, and offers a retry", async ({ page }) => {
    const panel = page.getByTestId("nearby-panel");

    await page.getByTestId("nearby-state-denied").click();
    await expect(panel.getByText(/Location is off/)).toBeVisible();

    await page.getByTestId("nearby-state-failed").click();
    await expect(panel.getByText(/map services aren.t answering/)).toBeVisible();

    await page.getByTestId("nearby-state-empty").click();
    await expect(panel.getByText(/No cafes mapped within \d+m/)).toBeVisible();
  });

  test("still offers cafes already logged when the map services are down", async ({ page }) => {
    await page.getByTestId("nearby-state-saved-only").click();
    const panel = page.getByTestId("nearby-panel");
    await expect(panel.getByText(/only cafes already logged/)).toBeVisible();
    await expect(panel.getByRole("button", { name: "Try again" })).toBeVisible();
    await panel.getByRole("button", { name: /Restore Cafe/ }).click();
    await expect(page.getByTestId("nearby-picked")).toHaveText("Restore Cafe");
  });

  test("retry is wired, not decorative", async ({ page }) => {
    await page.getByTestId("nearby-state-failed").click();
    await page.getByTestId("nearby-panel").getByRole("button", { name: "Try again" }).click();
    await expect(page.getByTestId("nearby-retries")).toHaveText("1");
  });

  test("distinguishes locating from querying, so a slow GPS fix isn't silent", async ({ page }) => {
    const panel = page.getByTestId("nearby-panel");

    await page.getByTestId("nearby-state-locating").click();
    await expect(panel.getByText("Finding your location…")).toBeVisible();

    await page.getByTestId("nearby-state-loading").click();
    await expect(panel.getByText("Looking for cafes near you…")).toBeVisible();
  });
});

// Falling-beans loading takeover (src/components/grinding-loader.tsx), shown
// while "Begin the tasting" is in flight.
test.describe("grinding loader", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("grinding-section").scrollIntoViewIfNeeded();
  });

  test("covers the screen and announces itself politely", async ({ page }) => {
    await page.getByTestId("grinding-show").click();
    const loader = page.getByRole("status").filter({ hasText: "Preparing your tasting…" });
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAttribute("aria-live", "polite");
  });

  // Scoped to this section: the inline-variant harness further down the page
  // renders its own beans, so a page-wide .grind-bean locator counts both.
  test("beans are animating, and the cup fills", async ({ page }) => {
    await page.getByTestId("grinding-show").click();
    const section = page.getByTestId("grinding-section");
    await expect(section.locator(".grind-bean")).toHaveCount(5);
    await expect(section.locator(".grind-fill")).toHaveCount(1);

    const animation = await section
      .locator(".grind-bean")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe("grind-bean-fall");
  });

  test("the beans are staggered, not dropping as one rank", async ({ page }) => {
    await page.getByTestId("grinding-show").click();
    const delays = await page
      .getByTestId("grinding-section")
      .locator(".grind-bean")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationDelay));
    expect(new Set(delays).size).toBe(delays.length);
  });
});

// Cold-start splash (src/app/app-boot-splash.tsx). Which routes it covers
// and how long it holds are unit-tested in src/lib/boot-splash.test.ts; what
// matters here is that it genuinely stays out of the way of the sign-in
// screen, and that the inline variant the Map hands over to keeps its
// surrounding chrome rather than taking the viewport.
test.describe("app boot splash", () => {
  test("does not cover the sign-in screen — landing there is a sign-in, not a launch", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
    await expect(page.getByText("Warming the cups…")).toHaveCount(0);
  });

  test("the inline variant fills its region instead of taking the viewport", async ({ page }) => {
    await page.goto("/dev-harness");
    const section = page.getByTestId("grinding-inline-section");
    await section.scrollIntoViewIfNeeded();

    const loader = section.getByRole("status");
    await expect(loader).toBeVisible();
    await expect(loader.getByText("Consulting the map…")).toBeVisible();
    // Same beans as the takeover, so the handover mid-boot doesn't jump.
    await expect(section.locator(".grind-bean")).toHaveCount(5);

    const position = await loader.evaluate((el) => getComputedStyle(el).position);
    expect(position).not.toBe("fixed");

    // Bounded by its 320px-tall parent rather than spanning the window.
    const box = (await loader.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.height).toBeLessThan(viewport.height);
  });
});

test.describe("welcome screen CTA", () => {
  test("the dismiss button is a real submit inside the form, so it can report pending", async ({ page }) => {
    await page.goto("/dev-harness");
    const section = page.getByTestId("welcome-section");
    await section.scrollIntoViewIfNeeded();
    const cta = section.getByRole("button", { name: /Begin the tasting/ });
    await expect(cta).toHaveAttribute("type", "submit");
    // Not yet in flight, so no takeover and the button is live. Keyed on the
    // takeover's own label rather than on beans, since the inline harness
    // elsewhere on this page legitimately has beans of its own.
    await expect(cta).toBeEnabled();
    await expect(page.getByText("Preparing your tasting…")).toHaveCount(0);
  });
});
