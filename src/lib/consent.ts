/**
 * Statistics consent (Kay, 2026-12-29: GA4 + Hotjar through Google Tag Manager, Consent Mode v2 "basic").
 * Nothing from Google or Hotjar loads until the visitor clicks "Allow statistics". The choice lives in localStorage
 * (`mph-consent`, no cookie) and is asked again after 12 months. "No thanks" removes the GA and Hotjar cookies.
 * Client-only helpers: every function checks for `window`.
 */

export const CONSENT_KEY = "mph-consent";
const CONSENT_VERSION = 1;
const MAX_AGE_DAYS = 365;
/** id of the banner's <section>; the pre-paint script below targets it. */
export const CONSENT_BANNER_ID = "consent-banner";

/**
 * Inline script for the root layout's <head>, so it runs before the banner is parsed (Ally 2026-12-30: the banner used to appear only after
 * hydration and became the mobile homepage's largest paint, 1.4 s → 3.4 s). The banner is now in the server HTML for
 * everyone; when a valid choice is already saved, this adds a <style> to <head> that hides it until React has read the
 * choice and removed it. Same validity rules as readConsent(). <head> because React tolerates extra nodes there.
 */
export function consentPrepaintScript(): string {
	const css = `#${CONSENT_BANNER_ID}[data-pending]{display:none}`;
	return `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(CONSENT_KEY)})||"null"),a=s&&(Date.now()-Date.parse(s.at))/864e5;if(s&&s.v===${CONSENT_VERSION}&&typeof s.analytics==="boolean"&&typeof s.at==="string"&&a>=0&&a<${MAX_AGE_DAYS}){var e=document.createElement("style");e.textContent=${JSON.stringify(css)};document.head.appendChild(e)}}catch(e){}`;
}

/** Dispatched on `window` by the footer's "Cookie settings" button to reopen the banner. */
export const CONSENT_OPEN_EVENT = "mph:consent-open";
/** Dispatched on `window` after the choice is saved, so every subscriber re-reads it (other tabs get "storage"). */
export const CONSENT_CHANGE_EVENT = "mph:consent-change";
/** A/B test assignments (src/lib/experiments.ts): stored only with consent, removed with it. */
export const EXPERIMENTS_KEY = "mph-exp";

/** For useSyncExternalStore: re-read the consent (and anything stored under it) when it changes. */
export function subscribeConsent(cb: () => void) {
	window.addEventListener(CONSENT_CHANGE_EVENT, cb);
	window.addEventListener("storage", cb);
	return () => {
		window.removeEventListener(CONSENT_CHANGE_EVENT, cb);
		window.removeEventListener("storage", cb);
	};
}

export type ConsentChoice = "granted" | "denied";

type Stored = { v: number; analytics: boolean; at: string };

declare global {
	interface Window {
		dataLayer?: unknown[];
	}
}

/** The saved choice, or null when the visitor hasn't chosen (or chose more than 12 months ago). */
export function readConsent(): ConsentChoice | null {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.localStorage.getItem(CONSENT_KEY);
		if (!raw) return null;
		const s = JSON.parse(raw) as Partial<Stored>;
		if (s.v !== CONSENT_VERSION || typeof s.analytics !== "boolean" || typeof s.at !== "string") return null;
		const age = (Date.now() - Date.parse(s.at)) / 86_400_000;
		if (!(age >= 0 && age < MAX_AGE_DAYS)) return null;
		return s.analytics ? "granted" : "denied";
	} catch {
		return null;
	}
}

export function saveConsent(choice: ConsentChoice) {
	try {
		const s: Stored = { v: CONSENT_VERSION, analytics: choice === "granted", at: new Date().toISOString().slice(0, 10) };
		window.localStorage.setItem(CONSENT_KEY, JSON.stringify(s));
	} catch {
		// Storage blocked: the banner simply shows again on the next page.
	}
}

/** GA (`_ga`, `_ga_<id>`, `_gid`, `_gat`), Google Ads link (`_gcl_*`) and Hotjar (`_hj*`) cookies. */
const TRACKING_COOKIE = /^(_ga|_gid|_gat|_gcl_|_hj)/;

/** Deletes the GA and Hotjar cookies and Hotjar's browser storage (`_hj…`, `hjViewportId`…) after "No thanks". */
export function clearTrackingStorage() {
	const host = window.location.hostname;
	const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
	for (const part of document.cookie.split(";")) {
		const name = part.split("=")[0]?.trim();
		if (!name || !TRACKING_COOKIE.test(name)) continue;
		for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
	}
	try {
		window.localStorage.removeItem(EXPERIMENTS_KEY);
		for (const store of [window.localStorage, window.sessionStorage]) {
			for (const k of Object.keys(store)) if (/^_?hj/.test(k)) store.removeItem(k);
		}
	} catch {
		// Storage blocked: nothing to clear.
	}
}

const GTM_SCRIPT_ID = "gtm-script";

/**
 * Loads the GTM container. Call only after consent. Consent Mode v2 defaults are set first: statistics granted,
 * everything advertising-related denied (no ads, no Google signals; Kay 2026-12-29).
 */
export const isGtmLoaded = () => typeof document !== "undefined" && !!document.getElementById(GTM_SCRIPT_ID);

export function loadGtm(gtmId: string) {
	if (!gtmId || document.getElementById(GTM_SCRIPT_ID)) return;
	const dataLayer = (window.dataLayer ??= []);
	// gtag() must push the `arguments` object itself: that is how GTM tells consent commands from events.
	const gtag = function (..._args: unknown[]) {
		// eslint-disable-next-line prefer-rest-params
		dataLayer.push(arguments);
	};
	gtag("consent", "default", {
		analytics_storage: "granted",
		ad_storage: "denied",
		ad_user_data: "denied",
		ad_personalization: "denied",
		functionality_storage: "denied",
		personalization_storage: "denied",
		security_storage: "granted",
	});
	gtag("set", "ads_data_redaction", true);
	// No Custom HTML tags or Custom JavaScript variables, even if someone publishes one in the container (Sig 2026-12-29).
	// Google's own tags and Hotjar's built-in template still run.
	dataLayer.push({ "gtm.blocklist": ["customScripts"] });
	dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
	const s = document.createElement("script");
	s.id = GTM_SCRIPT_ID;
	s.async = true;
	s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
	document.head.appendChild(s);
}

/**
 * Sends a key event to GTM (and from there to GA4), only for visitors who allowed statistics.
 * Never put personal data in `params` (Strict rule 11): no names, emails, phone numbers or message text.
 */
export function track(event: string, params: Record<string, string | number | boolean> = {}) {
	if (typeof window === "undefined" || readConsent() !== "granted") return;
	(window.dataLayer ??= []).push({ event, ...params });
}
