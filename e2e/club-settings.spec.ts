import { expect, test } from "@playwright/test";

// Owner-only rename/delete controls on the Clubs page (src/app/clubs/club-settings.tsx).
// Rendered via dev-harness rather than the real /clubs page, since that page
// needs a real authenticated session with real club data; only the toggle
// interactions are exercised here — never a real submit, which would hit
// renameClub/deleteClub with no session behind it.
test.describe("club settings", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dev-harness");
    await page.getByTestId("club-settings-section").scrollIntoViewIfNeeded();
  });

  test("rename: Edit reveals a pre-filled input, Cancel reverts to the plain name", async ({ page }) => {
    const section = page.getByTestId("club-settings-section");
    await expect(section.getByText("Bristol Coffee Crew", { exact: true })).toBeVisible();

    await section.getByRole("button", { name: "Edit" }).click();
    const input = section.getByRole("textbox");
    await expect(input).toHaveValue("Bristol Coffee Crew");
    await expect(section.getByRole("button", { name: "Save" })).toBeVisible();

    await section.getByRole("button", { name: "Cancel" }).click();
    await expect(input).not.toBeVisible();
    await expect(section.getByText("Bristol Coffee Crew", { exact: true })).toBeVisible();
  });

  test("rename: editing the input doesn't touch the read-only name until saved", async ({ page }) => {
    const section = page.getByTestId("club-settings-section");
    await section.getByRole("button", { name: "Edit" }).click();
    const input = section.getByRole("textbox");
    await input.fill("Renamed Draft");
    await expect(input).toHaveValue("Renamed Draft");

    await section.getByRole("button", { name: "Cancel" }).click();
    await expect(section.getByText("Bristol Coffee Crew", { exact: true })).toBeVisible();
    await expect(section.getByText("Renamed Draft")).not.toBeVisible();
  });

  test("delete: two-step confirm warns it's permanent, for everyone, and keeps entries", async ({ page }) => {
    const section = page.getByTestId("club-settings-section");
    await expect(section.getByRole("button", { name: "Yes, delete for everyone" })).not.toBeVisible();

    await section.getByRole("button", { name: "Delete club" }).click();
    await expect(section.getByText(/Permanently delete .Bristol Coffee Crew. for all members\?/)).toBeVisible();
    await expect(section.getByText(/Nobody.s own entries are deleted/)).toBeVisible();
    await expect(section.getByRole("button", { name: "Yes, delete for everyone" })).toBeVisible();

    await section.getByRole("button", { name: "Cancel" }).click();
    await expect(section.getByRole("button", { name: "Yes, delete for everyone" })).not.toBeVisible();
    await expect(section.getByRole("button", { name: "Delete club" })).toBeVisible();
  });

  test("leave: separate from delete, and says who takes over", async ({ page }) => {
    const section = page.getByTestId("club-settings-section");
    await section.getByRole("button", { name: "Leave club" }).click();
    await expect(section.getByText(/The club carries on without you/)).toBeVisible();
    await expect(section.getByText(/Sam becomes the owner/)).toBeVisible();
    await expect(section.getByRole("button", { name: "Yes, leave" })).toBeVisible();
    await expect(section.getByText(/Permanently delete/)).toHaveCount(0);

    await section.getByRole("button", { name: "Cancel" }).click();
    await expect(section.getByRole("button", { name: "Leave club" })).toBeVisible();
  });
});
