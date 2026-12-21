import { expect, test } from "@playwright/test";

const user = { id: "99999999-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", is_anonymous: true };
const session = {
  access_token: "e30.e30.e30",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "r",
  user,
};
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

test.describe("demo", () => {
  test("signs in anonymously, asks for sample data, and heads into the app", async ({ page }) => {
    let seeded = false;
    await page.route("**/auth/v1/signup*", (r) =>
      r.request().method() === "OPTIONS" ? r.fulfill({ headers: cors }) : r.fulfill({ json: session, headers: cors }),
    );
    await page.route("**/rest/v1/rpc/start_demo", (r) => {
      if (r.request().method() === "POST") seeded = true;
      return r.fulfill({ status: r.request().method() === "POST" ? 204 : 200, headers: cors });
    });
    await page.goto("/login");
    const intoApp = page.waitForRequest((r) => new URL(r.url()).pathname === "/");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await intoApp;
    expect(seeded).toBe(true);
  });

  test("says so when the demo can't start, and lets you try again", async ({ page }) => {
    await page.route("**/auth/v1/signup*", (r) =>
      r.fulfill({ status: 422, json: { msg: "Anonymous sign-ins are disabled" }, headers: cors }),
    );
    await page.goto("/login");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page.getByText(/demo couldn.t start/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Try the demo" })).toBeEnabled();
  });
});

test("coming back after a while fetches fresh data; a quick switch doesn't", async ({ page }) => {
  await page.clock.install();
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  let refreshes = 0;
  page.on("request", (r) => {
    if (r.headers()["rsc"]) refreshes += 1;
  });
  const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await page.clock.fastForward("05:00");
  await comeBack();
  await page.waitForTimeout(500);
  expect(refreshes).toBe(0);

  await page.clock.fastForward("30:00");
  await comeBack();
  await expect.poll(() => refreshes).toBeGreaterThan(0);
});
