/**
 * Preview hosts must never be indexed (Arch m2, 2026-11-22). Workers Builds preview URLs are public
 * `*.workers.dev` hosts that serve the full site with production data, so every Worker response on a
 * workers.dev host gets `X-Robots-Tag: noindex, nofollow`.
 *
 * The rule is the workers.dev suffix, not "host ≠ NEXT_PUBLIC_SITE_URL": the site URL is bundled at build time,
 * and a build with a local .env.local (localhost) would otherwise noindex production. merkadoph.se can never
 * match. Plain JS (not TS) because the Worker entry, cloudflare-worker.js, imports it.
 */

export const NOINDEX = "noindex, nofollow";

/** @param {string} requestUrl */
export function isPreviewHost(requestUrl) {
	try {
		const host = new URL(requestUrl).hostname.toLowerCase();
		return host === "workers.dev" || host.endsWith(".workers.dev");
	} catch {
		return false;
	}
}

/**
 * Returns the response unchanged on any other host; on a workers.dev host, a copy with noindex.
 * (A copy, because some responses, such as redirects, have read-only headers.)
 * @param {Request} request
 * @param {Response} response
 */
export function withPreviewNoindex(request, response) {
	if (!isPreviewHost(request.url)) return response;
	const copy = new Response(response.body, response);
	copy.headers.set("X-Robots-Tag", NOINDEX);
	return copy;
}
