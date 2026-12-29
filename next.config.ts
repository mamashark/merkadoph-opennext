import type { NextConfig } from "next";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : "*.supabase.co";
// Media library (Cloudflare R2 custom domain, 2026-11-27). The Supabase host stays allowed until no content links to it.
const mediaHost = new URL(process.env.NEXT_PUBLIC_MEDIA_URL || "https://media.merkadoph.se").hostname;
const isProd = process.env.NODE_ENV === "production";

// GA4 + Hotjar through Google Tag Manager, loaded only after consent (Kay, 2026-12-29; src/lib/consent.ts).
// Hotjar hosts follow Hotjar's CSP guide; Google Ads has no tag on the site (conversions are imported from GA4).
const gtm = "https://www.googletagmanager.com";
const ga = "https://*.google-analytics.com https://*.analytics.google.com";
const hotjar = "https://*.hotjar.com";

/**
 * Content-Security-Policy (security.md §13). No nonces on purpose: Next.js 16 nonce CSP forces every
 * page to render per request, which would disable our ISR/page cache — so inline scripts are allowed,
 * while sources, framing, plugins, base URL and form targets stay locked down.
 */
const buildCsp = (analytics: boolean) =>
	[
		"default-src 'self'",
		`script-src 'self' 'unsafe-inline' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://static.cloudflareinsights.com ${analytics ? `${gtm} ${hotjar}` : ""}`,
		`style-src 'self' 'unsafe-inline' ${analytics ? hotjar : ""}`,
		`img-src 'self' data: blob: https://${mediaHost} https://${supabaseHost} ${analytics ? `${gtm} ${ga} ${hotjar}` : ""}`,
		`font-src 'self' data: ${analytics ? hotjar : ""}`,
		// Blog videos / reels are files in our own media library (the same hosts images come from). No third-party players.
		`media-src 'self' https://${mediaHost} https://${supabaseHost}`,
		`connect-src 'self' https://www.google.com/recaptcha/ https://cloudflareinsights.com ${analytics ? `${gtm} ${ga} ${hotjar} https://*.hotjar.io wss://*.hotjar.com` : ""}`,
		"frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/",
		"frame-ancestors 'none'",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"manifest-src 'self'",
		"worker-src 'self' blob:",
		"upgrade-insecure-requests",
	]
		.join("; ")
		.replace(/ +;/g, ";");

const baseHeaders = [
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{ key: "X-Frame-Options", value: "DENY" },
	{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
	{ key: "Cross-Origin-Opener-Policy", value: "same-origin" },
	...(isProd
		? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
		: []),
];
const cspHeader = (analytics: boolean) => (isProd ? [{ key: "Content-Security-Policy", value: buildCsp(analytics) }] : []);

const nextConfig: NextConfig = {
	poweredByHeader: false,
	images: {
		// Press clippings use quality 90; Next only honours listed qualities (default [75]).
		qualities: [75, 90],
		remotePatterns: [
			{ protocol: "https", hostname: mediaHost, pathname: "/**" },
			{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" },
		],
	},
	experimental: {
		// Media uploads go through Server Actions: 5 × 2 MB WebP, or one 20 MB blog video (upload-rules.ts), + form overhead.
		serverActions: { bodySizeLimit: "22mb" },
		// B56: group CSS by what each route imports, so /our-story and the other theme pages stop loading the homepage CSS.
		cssChunking: { type: "graph", requestCost: 5000 },
	},
	async headers() {
		return [
			{ source: "/:path*", headers: [...baseHeaders, ...cspHeader(true)] },
			// Staff pages never load GTM, GA or Hotjar: keep those hosts out of their CSP (Sig 2026-12-29), so an XSS there can't
			// pull in a container or send data to someone else's GA property. `:path*` also matches the bare /admin and /login. Later rules override earlier ones for the same key.
			// (Production only, like the CSP itself: Next refuses a rule with no headers.)
			...(isProd ? ["/admin/:path*", "/login/:path*"].map((source) => ({ source, headers: cspHeader(false) })) : []),
		];
	},
	// Portfolio became Community Impact (2026-11-19). Relative destinations, so they follow the site's own host.
	async redirects() {
		return [
			{ source: "/portfolio", destination: "/impact", permanent: true },
			{ source: "/portfolio/:slug", destination: "/impact/:slug", permanent: true },
		];
	},
};

export default nextConfig;

// Enable calling `getCloudflareContext()` in `next dev`.
// See https://opennext.js.org/cloudflare/bindings#local-access-to-bindings.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
// Remote bindings (the R2 media bucket, `"remote": true` in wrangler.jsonc) only in `next dev`: `next build` runs this
// too, and CI has no Cloudflare credentials to open a remote session.
initOpenNextCloudflareForDev({ remoteBindings: process.env.NODE_ENV === "development" });
