import { test, expect } from "@playwright/test";
import { isPreviewHost, withPreviewNoindex, NOINDEX } from "../../src/lib/preview-noindex.js";

/* workers.dev preview hosts get noindex; every other host never does (Arch m2). */

const SITE = "https://site.example";
const PREVIEW = "https://abc123-worker.account.workers.dev";

test("only workers.dev hosts are preview hosts", () => {
	expect(isPreviewHost(`${PREVIEW}/blogs?page=2`)).toBe(true);
	expect(isPreviewHost("https://WORKER.Account.Workers.Dev/")).toBe(true);
	expect(isPreviewHost(`${SITE}/`)).toBe(false);
	expect(isPreviewHost("http://localhost:8787/")).toBe(false);
	expect(isPreviewHost("https://notworkers.dev/")).toBe(false);
	expect(isPreviewHost("https://workers.dev.site.example/")).toBe(false);
	expect(isPreviewHost("not a url")).toBe(false);
});

test("other hosts' responses pass through untouched", () => {
	const res = new Response("ok");
	expect(withPreviewNoindex(new Request(`${SITE}/`), res)).toBe(res);
	expect(res.headers.get("X-Robots-Tag")).toBeNull();
});

test("preview responses get noindex and keep status, headers and body", async () => {
	const res = new Response("hello", { status: 404, headers: { "Cache-Control": "no-store" } });
	const out = withPreviewNoindex(new Request(`${PREVIEW}/robots.txt`), res);
	expect(out.status).toBe(404);
	expect(out.headers.get("Cache-Control")).toBe("no-store");
	expect(out.headers.get("X-Robots-Tag")).toBe(NOINDEX);
	expect(await out.text()).toBe("hello");
});

test("redirects (read-only headers) get noindex too", () => {
	const out = withPreviewNoindex(new Request(`${PREVIEW}/old`), Response.redirect(`${PREVIEW}/new`, 301));
	expect(out.status).toBe(301);
	expect(out.headers.get("Location")).toBe(`${PREVIEW}/new`);
	expect(out.headers.get("X-Robots-Tag")).toBe(NOINDEX);
});
