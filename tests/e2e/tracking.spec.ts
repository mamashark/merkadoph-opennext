import { expect, test, type Page } from "@playwright/test";
import { BASE_URL } from "./base-url";
import { watchErrors } from "./helpers";

/**
 * Statistics events (docs/TRACKING_PLAN.md). track() checks only the saved consent, so these run without a GTM ID too.
 * GTM is stubbed (watchErrors): no test reaches Google.
 */
const consent = (analytics: boolean, extra: { name: string; value: string }[] = []) => ({
	cookies: [],
	origins: [
		{
			origin: BASE_URL,
			localStorage: [{ name: "mph-consent", value: JSON.stringify({ v: 1, analytics, at: new Date().toISOString().slice(0, 10) }) }, ...extra],
		},
	],
});
const HEADING_A = "Let’s create something good.";
const HEADING_B = "Tell us about your idea.";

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

test.describe("A/B test contact_copy", () => {
	test.describe("assigned variant B", () => {
		test.use({ storageState: consent(true, [{ name: "mph-exp", value: JSON.stringify({ contact_copy_2026_12: "b" }) }]) });

		test("shows B and sends one experiment_impression when the section is on screen", async ({ page }) => {
			const errors = watchErrors(page);
			await page.goto("/#contact");
			await expect(page.locator("#contact-title")).toHaveText(HEADING_B);
			await page.locator("#contact").scrollIntoViewIfNeeded();
			await expect
				.poll(async () => (await events(page)).filter((e) => (e as { event: string }).event === "experiment_impression"))
				.toEqual([{ event: "experiment_impression", experiment_id: "contact_copy_2026_12", variant_id: "b" }]);
			expect(errors.list).toEqual([]);
		});
	});

	test.describe("allowed, not yet assigned", () => {
		test.use({ storageState: consent(true) });

		test("gets a variant once and keeps it", async ({ page }) => {
			await page.goto("/#contact");
			await expect(page.locator("#contact-title")).toHaveText(/./);
			const first = await page.evaluate(() => JSON.parse(localStorage.getItem("mph-exp") ?? "{}").contact_copy_2026_12);
			expect(["a", "b"]).toContain(first);
			await page.reload();
			await expect(page.locator("#contact-title")).toHaveText(first === "b" ? HEADING_B : HEADING_A);
			expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mph-exp") ?? "{}").contact_copy_2026_12)).toBe(first);
		});
	});

	test.describe("without consent", () => {
		test.use({ storageState: consent(false) });

		test("shows A and stores nothing", async ({ page }) => {
			await page.goto("/#contact");
			await expect(page.locator("#contact-title")).toHaveText(HEADING_A);
			await page.waitForTimeout(500);
			expect(await page.evaluate(() => localStorage.getItem("mph-exp"))).toBeNull();
			expect(await events(page)).toEqual([]);
		});
	});
});

test.describe("A/B test: consent given mid-page", () => {
	test.use({ storageState: { cookies: [], origins: [] } });

	test("doesn't join the test until the next page load (no biased impression)", async ({ page }) => {
		watchErrors(page);
		await page.goto("/#contact");
		const banner = page.getByRole("region", { name: "Statistics cookies" });
		await banner.waitFor();
		await banner.getByRole("button", { name: "Allow statistics" }).click();
		await page.locator("#contact").scrollIntoViewIfNeeded();
		await page.waitForTimeout(800);
		await expect(page.locator("#contact-title")).toHaveText(HEADING_A);
		expect((await events(page)).filter((e) => (e as { event: string }).event === "experiment_impression")).toEqual([]);
		expect(await page.evaluate(() => localStorage.getItem("mph-exp"))).toBeNull();

		await page.reload();
		await page.locator("#contact").scrollIntoViewIfNeeded();
		await expect
			.poll(async () => (await events(page)).filter((e) => (e as { event: string }).event === "experiment_impression").length)
			.toBe(1);
	});
});
