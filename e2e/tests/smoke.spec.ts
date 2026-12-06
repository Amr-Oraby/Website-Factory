import { test, expect } from "@playwright/test";

test.describe("Starter smoke", () => {
  test("renders English LTR and Arabic RTL home pages", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");

    await page.goto("/ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });
});
