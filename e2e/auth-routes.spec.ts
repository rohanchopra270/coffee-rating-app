import { expect, test } from "@playwright/test";

// These hit the real routes with no session. They exercise the actual
// pages, layout, fonts, Tailwind tokens and hydration — not fixtures.
test.describe("unauthenticated routes", () => {
  test("login page renders its form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  });

  test("signup page renders its form", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  test("protected routes redirect to login", async ({ page }) => {
    for (const path of [
      "/",
      "/feed",
      "/profile",
      "/profile/entries",
      "/profile/wishlist",
      "/profile/00000000-0000-4000-8000-000000000000",
      "/profile/00000000-0000-4000-8000-000000000000/entries",
      "/profile/00000000-0000-4000-8000-000000000000/wishlist",
      "/clubs",
      "/clubs/00000000-0000-4000-8000-000000000000/entries",
      "/clubs/00000000-0000-4000-8000-000000000000/wishlist",
      "/entries/new",
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test("email and password inputs use types that trigger the right mobile keyboards", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");
  });

  test("renders with the app's warm background token, not stark white", async ({ page }) => {
    await page.goto("/login");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(251, 250, 247)"); // --background #FBFAF7
  });

  test("page has no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
});

test.describe("PWA", () => {
  test("serves a valid manifest with the installable fields iOS needs", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.name).toBe("Coffee Connoisseur");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
  });

  test("serves the icons the manifest points at", async ({ request }) => {
    for (const icon of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"]) {
      const res = await request.get(icon);
      expect(res.ok(), `${icon} should be served`).toBeTruthy();
      expect(res.headers()["content-type"]).toContain("image/png");
    }
  });

  test("links the apple-touch-icon so Add to Home Screen uses the real icon", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      /apple-touch-icon\.png/,
    );
  });
});
