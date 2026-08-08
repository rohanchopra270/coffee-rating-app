import { expect, test } from "@playwright/test";

// Drives the real RatingDial in a real browser: pointer capture, SVG
// bounding-box maths and keyboard handling can't be verified by unit tests
// on the geometry alone.
test.describe("RatingDial", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await expect(page.getByTestId("dial-section")).toBeVisible();
  });

  test("renders as an accessible slider", async ({ page }) => {
    const dial = page.getByTestId("dial-section").getByRole("slider", { name: "Rating" });
    await expect(dial).toBeVisible();
    await expect(dial).toHaveAttribute("aria-valuemin", "1");
    await expect(dial).toHaveAttribute("aria-valuemax", "10");
    await expect(dial).toHaveAttribute("aria-valuenow", "5");
  });

  test("keyboard steps, clamps and jumps", async ({ page }) => {
    const dial = page.getByTestId("dial-section").getByRole("slider", { name: "Rating" });
    const value = page.getByTestId("dial-value");

    await dial.focus();
    await page.keyboard.press("ArrowRight");
    await expect(value).toHaveText("6");

    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(value).toHaveText("4");

    await page.keyboard.press("End");
    await expect(value).toHaveText("10");
    await page.keyboard.press("ArrowRight"); // must clamp, not overflow
    await expect(value).toHaveText("10");

    await page.keyboard.press("Home");
    await expect(value).toHaveText("1");
    await page.keyboard.press("ArrowLeft"); // must clamp at the bottom
    await expect(value).toHaveText("1");
  });

  test("dragging around the arc sets the value from pointer position", async ({ page }) => {
    const dial = page.getByTestId("dial-section").getByRole("slider", { name: "Rating" });
    const value = page.getByTestId("dial-value");
    const box = (await dial.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const r = box.width * 0.4;
    const at = (deg: number) => ({
      x: cx + r * Math.cos((deg * Math.PI) / 180),
      y: cy + r * Math.sin((deg * Math.PI) / 180),
    });

    // Arc start (lower-left) is 1.
    const start = at(135);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(value).toHaveText("1");

    // Straight up is the middle of the range.
    const top = at(270);
    await page.mouse.move(top.x, top.y);
    await expect(value).toHaveText("6");

    // Arc end (lower-right) is 10.
    const end = at(45);
    await page.mouse.move(end.x, end.y);
    await expect(value).toHaveText("10");
    await page.mouse.up();
  });

  test("dragging into the bottom gap snaps to the nearer end", async ({ page }) => {
    // Regression for the original bug: the whole gap clamped to 10, so
    // pushing past the low end jumped the rating from 1 to 10.
    const dial = page.getByTestId("dial-section").getByRole("slider", { name: "Rating" });
    const value = page.getByTestId("dial-value");
    const box = (await dial.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const r = box.width * 0.4;
    const at = (deg: number) => ({
      x: cx + r * Math.cos((deg * Math.PI) / 180),
      y: cy + r * Math.sin((deg * Math.PI) / 180),
    });

    const start = at(135);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(value).toHaveText("1");

    // Just past the low end, inside the dead zone: must stay 1.
    const justPastLow = at(125);
    await page.mouse.move(justPastLow.x, justPastLow.y);
    await expect(value).toHaveText("1");

    // Just past the high end, inside the dead zone: must be 10.
    const justPastHigh = at(55);
    await page.mouse.move(justPastHigh.x, justPastHigh.y);
    await expect(value).toHaveText("10");
    await page.mouse.up();
  });

  test("does not change value on pointer move without a press", async ({ page }) => {
    const dial = page.getByTestId("dial-section").getByRole("slider", { name: "Rating" });
    const value = page.getByTestId("dial-value");
    const box = (await dial.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await expect(value).toHaveText("5");
  });
});
