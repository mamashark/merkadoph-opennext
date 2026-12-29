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

// Ally 2026-12-30: rendered only after hydration, the banner became the mobile homepage's largest paint (1.4 s → 3.4 s
// on the live site). It is now in the server HTML, and a saved choice hides it before it can paint.
test("first visit: the banner is in the server HTML, so it paints with the page", async ({ page, request }) => {
	await openFresh(page);
	const html = await (await request.get("/blogs")).text();
	expect(html).toContain('id="consent-banner"');
	expect(html).toContain("Allow statistics");
});

for (const analytics of [false, true]) {
	test(`returning visitor (${analytics ? "allowed" : "declined"}): the banner never shows, not even before hydration`, async ({ page }) => {
		const errors = watchErrors(page);
		await openFresh(page);
		await page.route(GTM, (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
		const at = new Date().toISOString().slice(0, 10);
		await page.addInitScript((v) => {
			localStorage.setItem("mph-consent", v);
			// Check on every frame from the first one whether the banner is visible.
			(window as unknown as { __bannerSeen: boolean }).__bannerSeen = false;
			const check = () => {
				const el = document.getElementById("consent-banner");
				if (el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== "none") (window as unknown as { __bannerSeen: boolean }).__bannerSeen = true;
				requestAnimationFrame(check);
			};
			requestAnimationFrame(check);
		}, JSON.stringify({ v: 1, analytics, at }));
		await page.goto("/blogs");
		// Hydrated once React has removed the banner; two more frames so the per-frame check has seen the final state.
		await expect(page.locator("#consent-banner")).toHaveCount(0);
		await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
		expect(await page.evaluate(() => (window as unknown as { __bannerSeen: boolean }).__bannerSeen)).toBe(false);
		// Cookie settings still reopens it (the pre-paint rule only hides the server copy).
		await page.getByRole("button", { name: "Cookie settings" }).click();
		await expect(banner(page)).toBeVisible();
		expect(errors.list).toEqual([]);
	});
}

test.describe("without JavaScript", () => {
	test.use({ javaScriptEnabled: false });
	test("no banner: nothing can load, so there is nothing to ask", async ({ page }) => {
		await page.goto("/blogs");
		const html = await page.content();
		test.skip(!html.includes('id="consent-banner"'), "No GTM container ID in this build.");
		await expect(page.locator("#consent-banner")).toBeHidden();
	});
});

// Arvid 2026-12-30: the pre-paint script repeats readConsent()'s rules. A stored value it treats as a choice but
// readConsent() doesn't would hide the banner from someone who must be asked; these must still see it.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
for (const [label, value] of [
	["expired (400 days)", JSON.stringify({ v: 1, analytics: true, at: daysAgo(400) })],
	["dated in the future", JSON.stringify({ v: 1, analytics: true, at: daysAgo(-10) })],
	["another version", JSON.stringify({ v: 2, analytics: true, at: daysAgo(0) })],
	["analytics not a boolean", JSON.stringify({ v: 1, analytics: "yes", at: daysAgo(0) })],
	["not JSON", "granted"],
] as const) {
	test(`stored choice ${label}: the banner is asked again`, async ({ page }) => {
		await openFresh(page);
		await page.addInitScript((v) => localStorage.setItem("mph-consent", v), value);
		await page.goto("/blogs");
		await expect(banner(page)).toBeVisible();
		expect(await page.evaluate(() => [...document.head.querySelectorAll("style")].some((s) => s.textContent?.includes("consent-banner")))).toBe(false);
	});
}

// Arvid 2026-12-30: the homepage renders SiteShell itself, so moving between it and other pages renders the shell
// (and the banner) on the client, without the pre-paint script.
for (const returning of [false, true]) {
	test(`client-side navigation into the homepage (${returning ? "returning visitor" : "first visit"})`, async ({ page }) => {
		const errors = watchErrors(page);
		await openFresh(page);
		if (returning) await banner(page).getByRole("button", { name: "No thanks" }).click();
		await page.getByRole("link", { name: /Merkado PH/ }).first().click();
		await page.waitForURL((u) => u.pathname === "/");
		if (returning) {
			await page.waitForTimeout(500);
			await expect(page.locator("#consent-banner")).toHaveCount(0);
		} else {
			await expect(banner(page)).toBeVisible();
		}
		expect(errors.list).toEqual([]);
	});
}
