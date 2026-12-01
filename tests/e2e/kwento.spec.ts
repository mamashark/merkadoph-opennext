import { expect, test } from "@playwright/test";
import { hasHorizontalScroll, watchErrors } from "./helpers";

/*
 * Kwentong Sari-Sari wall (spec v3 §10, Arvid m16). These read live data and must pass with ZERO stories as well as
 * with some: no test depends on a specific story.
 */

test("the wall renders, with stories or the empty state", async ({ page }) => {
	const errors = watchErrors(page);
	const res = await page.goto("/kwentong-sari-sari", { waitUntil: "load" });
	expect(res?.status()).toBe(200);
	await expect(page.getByRole("heading", { level: 1, name: "Kwentong Sari-Sari" })).toBeVisible();
	const cards = page.getByRole("list", { name: "Stories" }).getByRole("link");
	const empty = page.getByText("No stories here yet");
	await expect(cards.first().or(empty)).toBeVisible();
	expect(errors.list).toEqual([]);
});

test("filters are plain links that work without JavaScript", async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto("/kwentong-sari-sari", { waitUntil: "load" });
	const tabs = page.getByRole("navigation", { name: "Kind of story" });
	await tabs.getByRole("link", { name: "Photo stories" }).click();
	await expect(page).toHaveURL(/\?type=photos$/);
	await expect(tabs.getByRole("link", { name: "Photo stories" })).toHaveAttribute("aria-current", "page");
	await expect(page.getByRole("list", { name: "Stories" }).or(page.getByText("No stories here yet"))).toBeVisible();
	await context.close();
});

test("unknown filter values are ignored, not errors", async ({ page }) => {
	const res = await page.goto("/kwentong-sari-sari?type=nonsense&tag=%7Bnot-a-tag%7D", { waitUntil: "load" });
	expect(res?.status()).toBe(200);
	await expect(page.getByRole("navigation", { name: "Kind of story" }).getByRole("link", { name: "All stories" })).toHaveAttribute("aria-current", "page");
});

test("a page past the end is a 404", async ({ page }) => {
	const res = await page.goto("/kwentong-sari-sari?page=999");
	expect(res?.status()).toBe(404);
});

test("an unknown story is a 404", async ({ page }) => {
	const res = await page.goto("/kwentong-sari-sari/this-story-does-not-exist-0");
	expect(res?.status()).toBe(404);
	await expect(page.getByRole("link", { name: "Browse all stories" })).toBeVisible();
});

test("no horizontal scroll at 320px", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto("/kwentong-sari-sari", { waitUntil: "load" });
	expect(await hasHorizontalScroll(page)).toBe(false);
});
