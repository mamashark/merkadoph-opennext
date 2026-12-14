import { expect, test, type APIRequestContext } from "@playwright/test";
import { BUSINESS_PAGES, SHOW_BUSINESSES } from "./helpers";

// B56 guard (Kay, 2026-12-02): the business pages load the small shared page theme, not the homepage's stylesheet.
// `cssChunking: "graph"` (next.config.ts) is what keeps them apart, and a later CSS change or a Next upgrade could
// merge them again without anyone noticing. Relative to the homepage, so normal CSS growth doesn't trip it:
// when the split holds, each page loads ~29 KB less CSS than "/"; when merged, they load the same.
const THEME_PAGES = ["/our-story", "/tahooo", ...(SHOW_BUSINESSES ? BUSINESS_PAGES : [])];
const MIN_SAVING = 15_000; // bytes of raw CSS a theme page must load less than the homepage

async function cssBytes(request: APIRequestContext, route: string): Promise<{ files: number; bytes: number }> {
	const res = await request.get(route);
	expect(res.status(), `${route} status`).toBe(200);
	const html = await res.text();
	const hrefs = [...new Set([...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css[^"]*)"/g)].map((m) => m[1]))];
	let bytes = 0;
	for (const href of hrefs) {
		const css = await request.get(href);
		expect(css.status(), `${href} status`).toBe(200);
		bytes += (await css.body()).length;
	}
	return { files: hrefs.length, bytes };
}

test("theme pages don't load the homepage stylesheet (B56)", async ({ request }) => {
	const home = await cssBytes(request, "/");
	expect(home.files, "the homepage links stylesheets").toBeGreaterThan(0);
	for (const route of THEME_PAGES) {
		const page = await cssBytes(request, route);
		expect(page.files, `${route} links stylesheets`).toBeGreaterThan(0);
		expect(
			page.bytes,
			`${route} loads ${page.bytes} B of CSS vs ${home.bytes} B on "/": the homepage stylesheet is probably back in its chunk (check cssChunking in next.config.ts)`,
		).toBeLessThanOrEqual(home.bytes - MIN_SAVING);
	}
});
