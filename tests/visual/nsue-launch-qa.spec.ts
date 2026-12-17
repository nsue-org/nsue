import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/news",
  "/blog",
  "/events",
  "/help",
  "/contact",
  "/donate",
  "/give-in-kind",
  "/id-card",
  "/directory",
  "/freelance",
  "/sports-tryouts",
  "/pricing",
  "/product/dev",
];

test.describe("NSUE Public Website & Responsive QA", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`Public route ${route} loads cleanly without horizontal overflow`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.setViewportSize({ width: 1440, height: 900 });
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      await expect(page.locator("header").first()).toBeVisible();
      await expect(page.locator("footer").first()).toBeVisible();

      const desktopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(desktopOverflow).toBe(false);

      await page.setViewportSize({ width: 390, height: 844 });
      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(mobileOverflow).toBe(false);
      expect(pageErrors).toEqual([]);
    });
  }

  test("Header Resources menu, Announcement dismiss, and Get Involved link", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Dismiss banner
    const closeBtn = page.getByRole("button", { name: "Close banner" });
    if (await closeBtn.isVisible()) {
      await closeBtn.click();
      await expect(page.getByRole("region", { name: "Announcement" })).toHaveCount(0);
    }

    // Open Resources mega-menu
    await page.getByRole("button", { name: "Resources" }).click();
    await expect(page.getByText("Union for")).toBeVisible();
    await expect(page.getByText("NSUE Executive Workspace")).toBeVisible();
    await page.keyboard.press("Escape");

    // Get Involved link navigates cleanly to /events
    await page.getByRole("link", { name: "Get Involved" }).first().click();
    await expect(page).toHaveURL(/\/events/);
  });

  test("Protected workspace redirects unauthenticated visitors to /workspace/login", async ({ page }) => {
    await page.goto("/workspace", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/workspace\/login/);
    await expect(page.getByText("NSUE Executive Workspace", { exact: true })).toBeVisible();
  });

  test("Public & Admin API endpoints enforce auth and return valid payloads", async ({ request }) => {
    const siteRes = await request.get("/api/public/site");
    expect(siteRes.status()).toBe(200);
    const siteJson = await siteRes.json();
    expect(siteJson.banner).toBeTruthy();
    expect(siteJson.navigation).toBeTruthy();

    const postsRes = await request.get("/api/public/posts");
    expect(postsRes.status()).toBe(200);
    const postsJson = await postsRes.json();
    expect(Array.isArray(postsJson.posts)).toBe(true);

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain("Disallow: /workspace");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).not.toContain("/workspace");
    expect(sitemapXml).toContain("/id-card");
    expect(sitemapXml).toContain("/directory");
    expect(sitemapXml).toContain("/freelance");

    const dirRes = await request.get("/api/public/directory");
    expect(dirRes.status()).toBe(200);
    const freeRes = await request.get("/api/public/freelance");
    expect(freeRes.status()).toBe(200);

    const migrateRes = await request.post("/api/admin/migrate-nsue");
    expect(migrateRes.status()).toBe(401);

    const execRes = await request.post("/api/admin/executives", {
      data: { action: "invite", workspaceId: "test" },
    });
    expect(execRes.status()).toBe(401);

    const devStoreRes = await request.get("/api/workspace");
    expect(devStoreRes.status()).toBe(403);
  });
});
