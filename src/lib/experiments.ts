/**
 * A/B tests (Kay, 2026-12-29: small and homemade, no testing tool). Client-side helpers.
 *
 * - Only visitors who allowed statistics take part. Everyone else sees the control and stores nothing.
 * - A visitor gets a random variant once; it is kept in localStorage (`mph-exp`) and removed when consent is withdrawn.
 * - `experiment_impression` is sent when the tested part is on screen; `generate_lead` carries the variants
 *   (`exp_<name>` parameters) so GA4 can compare conversion per variant. See docs/TRACKING_PLAN.md.
 * - To end a test: make the winner the normal copy, then set `active: false` (or delete the test).
 */
import { EXPERIMENTS_KEY, readConsent } from "@/lib/consent";

export const EXPERIMENTS = {
	contact_copy: { id: "contact_copy_2026_12", variants: ["a", "b"], active: true },
} as const satisfies Record<string, { id: string; variants: readonly string[]; active: boolean }>;

export type ExperimentName = keyof typeof EXPERIMENTS;
export type Variant<N extends ExperimentName> = (typeof EXPERIMENTS)[N]["variants"][number];

function readAssignments(): Record<string, string> {
	try {
		const v = JSON.parse(window.localStorage.getItem(EXPERIMENTS_KEY) ?? "{}") as unknown;
		return v && typeof v === "object" ? (v as Record<string, string>) : {};
	} catch {
		return {};
	}
}

/**
 * The visitor's variant: the control ("a") without consent, on the server, or when the test is off.
 * Assigns and stores one at random the first time (so it is safe to call repeatedly: same answer every time).
 */
export function getVariant<N extends ExperimentName>(name: N): Variant<N> {
	const exp = EXPERIMENTS[name];
	const control = exp.variants[0] as Variant<N>;
	if (typeof window === "undefined" || !exp.active || readConsent() !== "granted") return control;
	const all = readAssignments();
	const saved = all[exp.id];
	if ((exp.variants as readonly string[]).includes(saved ?? "")) return saved as Variant<N>;
	const picked = exp.variants[Math.floor(Math.random() * exp.variants.length)] as Variant<N>;
	try {
		window.localStorage.setItem(EXPERIMENTS_KEY, JSON.stringify({ ...all, [exp.id]: picked }));
	} catch {
		return control; // Can't remember the choice: show the control rather than a variant that changes per page.
	}
	return picked;
}

/**
 * Consent as it was the first time this was asked in this page load (Arvid 2026-12-29). Only visitors who had already
 * consented when the tested part rendered take part; someone who clicks Allow mid-page joins on their next page load.
 * Otherwise only the variant that changes on screen (B) would get an impression for that page view, biasing the groups,
 * and B's copy would visibly swap in under the banner.
 */
let consentAtLoad: boolean | undefined;
export function consentedAtLoad(): boolean {
	if (typeof window === "undefined") return false;
	return (consentAtLoad ??= readConsent() === "granted");
}

/** `exp_<name>: variant` for every active test this visitor is in, to attach to conversion events. */
export function experimentParams(): Record<string, string> {
	if (typeof window === "undefined" || readConsent() !== "granted") return {};
	const all = readAssignments();
	const out: Record<string, string> = {};
	for (const [name, exp] of Object.entries(EXPERIMENTS)) if (exp.active && all[exp.id]) out[`exp_${name}`] = all[exp.id];
	return out;
}
