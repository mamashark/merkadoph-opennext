import { expect, test } from "@playwright/test";
import { hasHorizontalScroll, watchErrors } from "./helpers";

// /our-story: Exhibit 2 (the tindahan). Seven points, each with a dialog; the tour has Pause/Play and is off under reduced motion.
// Titles and the start of each text are Kay's words (local/buhay-hotspots.md).
const POINTS = [
	{ title: "Tindero Pedro", text: "The ever-reliable Tindero Pedro" },
	{ title: "Tindera Kay", text: "If you couldn't find Tindera Kay behind the counter" },
	{ title: "Little Tindera", text: "Our youngest tindera, who grew up alongside Merkado PH" },
	{ title: "Candy Jars — Pabili Po!", text: "Ah, Snow Bear, Maxx, Hany" },
	{ title: "Walis Tingting", text: "Every Filipino household knows the legendary walis tingting" },
	{ title: "Merkado PH Sari-Sari Store", text: "This sign once welcomed our sukis" },
	{ title: "Two Flags, Two Homes", text: "The Philippines — where our roots, flavours" },
];

test.describe("our story", () => {
	test("renders the picture, the seven titles and texts as a list, the credit, and Pause/Play toggles", async ({ page }) => {
		const errors = watchErrors(page);
		await page.setViewportSize({ width: 390, height: 844 });
		const res = await page.goto("/our-story", { waitUntil: "load" });
		expect(res?.status()).toBe(200);
		await expect(page.locator("h1")).toHaveCount(1);
		await expect(page.getByRole("img", { name: /Merkado PH Sari-Sari Store/ }).first()).toBeVisible();

		const items = page.locator("section[aria-labelledby=our-story-list] li");
		await expect(items).toHaveCount(POINTS.length);
		for (const [i, p] of POINTS.entries()) {
			await expect(items.nth(i).getByRole("heading", { level: 3 })).toHaveText(p.title);
			await expect(items.nth(i)).toContainText(p.text);
			await expect(page.getByRole("button", { name: p.title, exact: true })).toHaveCount(1);
		}
		await expect(page.getByText("Illustration by Ate Ethel's Fond Memories")).toBeVisible();

		const toggle = page.getByRole("button", { name: /(Pause|Play) tour/ });
		await expect(toggle).toHaveText("Pause tour");
		await expect(page.locator("[data-running]")).toHaveAttribute("data-running", "true");
		await toggle.click();
		await expect(toggle).toHaveText("Play tour");
		await expect(page.locator("[data-running]")).toHaveAttribute("data-running", "false");
		await toggle.click();
		await expect(toggle).toHaveText("Pause tour");

		// Focusing a point shows its label pill.
		await page.getByRole("button", { name: POINTS[0].title, exact: true }).focus();
		await expect(page.locator('p[aria-hidden="true"][data-on="true"]')).toHaveText(POINTS[0].title);

		expect(await hasHorizontalScroll(page)).toBe(false);
		expect(errors.list).toEqual([]);
	});

	test("a point opens its dialog with Kay's text; Esc closes it and focus returns", async ({ page }) => {
		await page.goto("/our-story", { waitUntil: "load" });
		// Pause the tour first, so the picture is still while we click.
		await page.getByRole("button", { name: "Pause tour" }).click();
		for (const p of [POINTS[1], POINTS[6]]) {
			const spot = page.getByRole("button", { name: p.title, exact: true });
			await spot.click();
			const dialog = page.getByRole("dialog", { name: p.title });
			await expect(dialog).toBeVisible();
			await expect(dialog).toContainText(p.text);
			await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(dialog).toBeHidden();
			await expect(spot).toBeFocused();
		}
		// A click in the dialog's padding does not close it; a click on the backdrop does.
		await page.getByRole("button", { name: POINTS[2].title, exact: true }).click();
		const open = page.getByRole("dialog", { name: POINTS[2].title });
		const box = (await open.boundingBox())!;
		await page.mouse.click(box.x + 4, box.y + 4);
		await expect(open).toBeVisible();
		await page.mouse.click(2, 2);
		await expect(open).toBeHidden();
		// The Close button works too.
		await page.getByRole("button", { name: POINTS[0].title, exact: true }).click();
		await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
		await expect(page.getByRole("dialog")).toBeHidden();
	});

	test("without JavaScript the picture, the list and the credit are there, with no dead buttons", async ({ browser }) => {
		const ctx = await browser.newContext({ javaScriptEnabled: false });
		const page = await ctx.newPage();
		const res = await page.goto("/our-story", { waitUntil: "load" });
		expect(res?.status()).toBe(200);
		await expect(page.getByRole("img", { name: /Merkado PH Sari-Sari Store/ }).first()).toBeVisible();
		const items = page.locator("section[aria-labelledby=our-story-list] li");
		await expect(items).toHaveCount(POINTS.length);
		for (const [i, p] of POINTS.entries()) await expect(items.nth(i).getByRole("heading", { level: 3 })).toHaveText(p.title);
		await expect(page.getByText("Illustration by Ate Ethel's Fond Memories")).toBeVisible();
		await expect(page.getByRole("button", { name: /(Pause|Play) tour/ })).toHaveCount(0);
		await expect(page.locator("button[aria-haspopup=dialog]")).toHaveCount(0);
		await ctx.close();
	});

	test.describe("reduced motion", () => {
		test.use({ reducedMotion: "reduce" });

		test("the tour does not run: no zoom, no pulsing, Play is offered", async ({ page }) => {
			await page.goto("/our-story", { waitUntil: "load" });
			await expect(page.getByRole("button", { name: "Play tour" })).toBeVisible();
			await expect(page.locator("[data-running]")).toHaveAttribute("data-running", "false");
			await page.waitForTimeout(3600); // longer than one tour step (3.2 s): the tour must not have moved
			const scene = page.locator("[data-running] > div").first();
			expect(await scene.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
			const pulse = await page.locator("[data-running] button").first().evaluate((el) => getComputedStyle(el, "::after").animationName);
			expect(pulse).toBe("none");
		});
	});
});
