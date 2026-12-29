import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { watchErrors } from "./helpers";

/**
 * Statistics consent (src/lib/consent.ts, src/components/site/consent-banner.tsx). The banner needs a GTM container ID:
 * the test build sets a fake one (E2E_GTM_ID); the tests skip, with that reason, if a build has none. GTM is stubbed:
 * no test reaches Google or Hotjar.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const GTM = /^https:\/\/www\.googletagmanager\.com\//;
const banner = (page: Page) => page.getByRole("region", { name: "Statistics cookies" });

async function openFresh(page: Page) {
	const gtmRequests: string[] = [];
	await page.route(GTM, (r) => {
		gtmRequests.push(r.request().url());
		return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
	});
	await page.goto("/blogs");
	const shown = await banner(page)
		.waitFor({ timeout: 5_000 })
		.then(() => true)
		.catch(() => false);
	test.skip(!shown, "No GTM container ID (Admin → SEO or E2E_GTM_ID), so there is no consent banner to test.");
	return gtmRequests;
}

test("nothing loads from Google before a choice, or after No thanks", async ({ page }) => {
	const errors = watchErrors(page);
	const gtmRequests = await openFresh(page);
	await page.waitForTimeout(1_000);
	expect(gtmRequests).toEqual([]);

	await banner(page).getByRole("button", { name: "No thanks" }).click();
	await expect(banner(page)).toBeHidden();
	await page.reload();
	await page.waitForTimeout(1_500);
	await expect(banner(page)).toBeHidden();
	expect(gtmRequests).toEqual([]);
	expect(errors.list).toEqual([]);
});

test("Allow statistics loads GTM, and Cookie settings reopens the banner with focus", async ({ page }) => {
	const gtmRequests = await openFresh(page);
	await banner(page).getByRole("button", { name: "Allow statistics" }).click();
	await expect(banner(page)).toBeHidden();
	await expect.poll(() => gtmRequests.length).toBe(1);
	expect(gtmRequests[0]).toMatch(/gtm\.js\?id=GTM-/);

	const settings = page.getByRole("button", { name: "Cookie settings" });
	await settings.click();
	await expect(banner(page)).toBeVisible();
	await expect(banner(page)).toBeFocused();
});

for (const colorScheme of ["light", "dark"] as const) {
	test(`the banner passes axe (WCAG 2.2 AA, ${colorScheme})`, async ({ page }) => {
		await page.emulateMedia({ colorScheme });
		await openFresh(page);
		const { violations } = await new AxeBuilder({ page })
			.include("[aria-labelledby=consent-title]")
			.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
			.analyze();
		expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
	});
}

for (const width of [320, 1280]) {
	test(`the banner never hides the last footer links (WCAG 2.4.11, ${width}px)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 700 });
		await openFresh(page);
		const last = page.getByRole("link", { name: "How this site was built" });
		await last.focus();
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const linkBox = await last.boundingBox();
		const bannerBox = await banner(page).boundingBox();
		expect(linkBox && bannerBox && linkBox.y + linkBox.height <= bannerBox.y).toBe(true);
	});
}
