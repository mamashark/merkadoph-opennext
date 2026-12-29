import { expect, test, type Page } from "@playwright/test";
import { watchErrors } from "./helpers";

/**
 * Statistics events (docs/TRACKING_PLAN.md). track() checks only the saved consent, so these run without a GTM ID too.
 * GTM is stubbed (watchErrors): no test reaches Google.
 */
const consent = (analytics: boolean) => ({
	cookies: [],
	origins: [
		{
			origin: "http://localhost:3310",
			localStorage: [{ name: "mph-consent", value: JSON.stringify({ v: 1, analytics, at: new Date().toISOString().slice(0, 10) }) }],
		},
	],
});

const events = (page: Page) =>
	page.evaluate(() =>
		(window.dataLayer ?? []).flatMap((e) => (e && typeof e === "object" && "event" in e && !String((e as { event: string }).event).startsWith("gtm.") ? [e] : [])),
	);

async function startContactForm(page: Page) {
	await page.goto("/tahooo");
	await page.getByLabel("Name").first().focus();
	await page.getByLabel("Email").first().focus();
}

test.describe("with statistics allowed", () => {
	test.use({ storageState: consent(true) });

	test("form_start is sent once, with no personal data", async ({ page }) => {
		const errors = watchErrors(page);
		await startContactForm(page);
		await page.getByLabel("Name").first().fill("Test Person");
		await expect.poll(() => events(page)).toEqual([{ event: "form_start", form_name: "contact" }]);
		expect(JSON.stringify(await events(page))).not.toContain("Test Person");
		expect(errors.list).toEqual([]);
	});

	test("opening the sky sends sky_open", async ({ page }) => {
		watchErrors(page);
		await page.goto("/");
		const open = page.getByRole("button", { name: "Open", exact: true });
		await open.waitFor({ timeout: 60_000 });
		await open.click();
		await expect.poll(async () => (await events(page)).map((e) => (e as { event: string }).event)).toContain("sky_open");
	});
});

test.describe("without consent", () => {
	test.use({ storageState: consent(false) });

	test("nothing is pushed to the dataLayer", async ({ page }) => {
		watchErrors(page);
		await startContactForm(page);
		await page.waitForTimeout(500);
		expect(await events(page)).toEqual([]);
	});
});
