import { expect, test } from "@playwright/test";

// Walkthrough shown after onboarding and again on every sign-in (see the
// welcomed_at gate in src/lib/supabase/middleware.ts, cleared on each login
// by signIn in src/app/login/actions.ts). Rendered via dev-harness rather
// than a real signup/login flow, since no test in this suite drives a full
// authenticated session — same reasoning as every other dev-harness section.
test.describe("welcome screen", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("welcome-section").scrollIntoViewIfNeeded();
  });

  test("renders the brand header and all three walkthrough sections", async ({ page }) => {
    const section = page.getByTestId("welcome-section");
    await expect(section.getByRole("heading", { name: "Coffee Connoisseur" })).toBeVisible();
    await expect(section.getByText("sip it, score it, snap it, map it")).toBeVisible();
    await expect(section.getByRole("heading", { name: "Bean there? Review it." })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Curate your map" })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Compare notes with your Coffee Club" })).toBeVisible();
  });

  // The legend dots must be colour-identical to the real rating ramp, not an
  // eyeballed approximation of it — both read the same ratingColor()
  // function, so this also guards against the two ever drifting apart.
  test("rating legend dots are colour-exact matches for ratingColor(1/4/7/10)", async ({ page }) => {
    const section = page.getByTestId("welcome-section");
    const dots = section.locator('svg[width="16"][height="16"] ellipse[fill^="rgb("]');
    await expect(dots).toHaveCount(4);

    const fills = await dots.evaluateAll((els) => els.map((el) => el.getAttribute("fill")));
    // Ramp stops per spec #palette: 1=rust, 4=amber, 7=olive, 10=moss.
    expect(fills).toEqual(["rgb(193,67,47)", "rgb(199,122,42)", "rgb(168,149,44)", "rgb(94,138,62)"]);
  });

  test("the wishlist legend bean is hollow (dashed outline, no fill)", async ({ page }) => {
    const section = page.getByTestId("welcome-section");
    const hollow = section.locator('svg[width="16"][height="16"] ellipse[stroke-dasharray]');
    await expect(hollow).toHaveCount(1);
    await expect(hollow).toHaveAttribute("fill", "none");
    await expect(section.getByText("hollow bean = on your wishlist")).toBeVisible();
  });

  test("has a single dismiss action wired to a real form submit, not a link", async ({ page }) => {
    const section = page.getByTestId("welcome-section");
    const cta = section.getByRole("button", { name: "Begin the tasting →" });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute("type", "submit");
  });
});
