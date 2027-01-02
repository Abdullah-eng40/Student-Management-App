import { expect, test } from "@playwright/test";

test("defaults to English and preserves the query string", async ({ page }) => {
  await page.goto("/history?month=2026-12");
  await expect(page).toHaveURL(/\/en\/history\?month=2026-12$/);
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
});

test("all six tabs work at 320 pixels and expose the current page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Management" });
  await expect(nav.getByRole("link")).toHaveCount(6);
  for (const [label, heading, path] of [
    ["History", "History", "/en/history"], ["Class", "Classes", "/en/classes"],
    ["Result", "Results", "/en/results"], ["Notice", "Announcements", "/en/announcements"],
    ["Summary", "Summary", "/en/summary"], ["Home", "Home", "/en"],
  ]) {
    const link = nav.getByRole("link", { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("Urdu retains locale and right-to-left direction when navigating", async ({ page }) => {
  await page.goto("/ur");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("link", { name: "نتائج" }).click();
  await expect(page).toHaveURL(/\/ur\/results$/);
  await expect(page.getByRole("heading", { name: "نتائج" })).toBeVisible();
});

test("health and install assets are public and independent of locale", async ({ request }) => {
  const health = await request.get("/api/v1/health", { maxRedirects: 0 });
  expect(health.status()).toBe(200);
  expect(health.headers()["cache-control"]).toBe("private, no-store");
  expect(health.headers()["x-content-type-options"]).toBe("nosniff");
  expect(health.headers()["content-security-policy"]).not.toContain("unsafe-eval");
  expect(await health.json()).toMatchObject({ data: { status: "ok" } });
  const response = await request.get("/manifest.webmanifest", { maxRedirects: 0 });
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.start_url).toBe("/en");
  expect(manifest.icons).toHaveLength(3);
  for (const icon of manifest.icons) {
    const asset = await request.get(icon.src, { maxRedirects: 0 });
    expect(asset.ok()).toBeTruthy();
    expect(asset.headers()["content-type"]).toBe("image/png");
    const bytes = await asset.body();
    const [width, height] = icon.sizes.split("x").map(Number);
    expect(bytes.readUInt32BE(16)).toBe(width);
    expect(bytes.readUInt32BE(20)).toBe(height);
  }
});

test("managed Auth email workflows remain closed without release configuration", async ({ page, request }) => {
  await page.goto("/en/login");
  await expect(page.getByRole("link", { name: "Reset or set password" })).toHaveCount(0);
  expect((await request.get("/en/account")).status()).toBe(404);
  const response = await request.post("/api/v1/auth/recovery", {
    headers: { Origin: "http://localhost:3000" },
    form: { locale: "en", email: "synthetic@example.test" },
  });
  expect(response.status()).toBe(404);
});
