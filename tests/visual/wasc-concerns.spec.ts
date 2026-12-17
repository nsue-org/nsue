import { test, expect } from "@playwright/test";

test.describe("West African Students' Conference 2026 Concerns Form", () => {
  test("renders heading, NSUE logo, and exactly five fields", async ({ page }) => {
    await page.goto("/west-african-conference-concerns", {
      waitUntil: "networkidle",
    });

    await expect(
      page.getByRole("heading", {
        name: "Submit Your Concerns to Be Raised at the West African Students' Conference 2026.",
      })
    ).toBeVisible();

    await expect(page.locator('header img[alt="NSUE"]')).toBeVisible();
    await expect(page.locator('section img[alt="NSUE"]')).toBeVisible();
    await expect(page.locator('section img[alt="Al-Azhar"]')).toBeVisible();

    const ogImageUrl = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    expect(ogImageUrl).toContain("/west-african-conference-concerns/opengraph-image");
    const parsedOgUrl = new URL(ogImageUrl!);
    const ogRes = await page.request.get(
      `${parsedOgUrl.pathname}${parsedOgUrl.search}`
    );
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()["content-type"]).toContain("image/png");

    await expect(page.getByLabel(/Full Name/i)).toBeVisible();
    await expect(page.getByLabel(/Full Name/i)).not.toHaveAttribute(
      "required",
      ""
    );
    await expect(page.getByLabel(/University \/ School/i)).toBeVisible();
    await expect(page.getByLabel(/Phone Number/i)).toBeVisible();
    await expect(
      page.getByLabel(
        /What is the problem or concern you want NSUE to raise at the conference\?/i
      )
    ).toBeVisible();
    await expect(
      page.getByLabel(
        /What do you think should be done to address this problem\?/i
      )
    ).toBeVisible();

    // Ensure only these 5 form fields exist inside the form
    const formFields = page.locator("form input, form textarea, form select");
    await expect(formFields).toHaveCount(5);
  });

  test("redirects legacy/prompt URL to /west-african-conference-concerns", async ({
    page,
  }) => {
    await page.goto("/compliant-for-west-african-conference", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/west-african-conference-concerns$/);
  });

  test("validates required fields on API and shows success message on submit", async ({
    page,
    request,
  }) => {
    const badRes = await request.post("/api/public/conference-concerns", {
      data: { fullName: "A", university: "", concern: "", suggestedSolution: "" },
    });
    expect(badRes.status()).toBe(400);

    await page.route("**/api/public/conference-concerns", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          submission: { id: "test-id", created_at: new Date().toISOString() },
        }),
      });
    });

    await page.goto("/west-african-conference-concerns", {
      waitUntil: "networkidle",
    });

    await page.getByLabel(/Full Name/i).fill("Amina Bello");
    await page.getByLabel(/University \/ School/i).fill("Al-Azhar University");
    await page.getByLabel(/Phone Number/i).fill("+201000000000");
    await page
      .getByLabel(
        /What is the problem or concern you want NSUE to raise at the conference\?/i
      )
      .fill("Delayed residence permit renewals for West African students.");
    await page
      .getByLabel(
        /What do you think should be done to address this problem\?/i
      )
      .fill("Establish a joint embassy and university liaison desk.");

    await page.getByRole("button", { name: /Submit Concern/i }).click();

    await expect(page.getByRole("status")).toContainText(
      "Thank you! Your concern has been submitted to NSUE for the West African Students' Conference 2026."
    );
  });
});
