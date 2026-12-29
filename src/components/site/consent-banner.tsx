"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CONSENT_OPEN_EVENT, clearTrackingStorage, isGtmLoaded, loadGtm, readConsent, saveConsent, type ConsentChoice } from "@/lib/consent";

/** Fired after the choice is saved, so every subscriber re-reads it (other tabs get the "storage" event). */
const CHANGE_EVENT = "mph:consent-change";
const subscribe = (cb: () => void) => {
	window.addEventListener(CHANGE_EVENT, cb);
	window.addEventListener("storage", cb);
	return () => {
		window.removeEventListener(CHANGE_EVENT, cb);
		window.removeEventListener("storage", cb);
	};
};

const button =
	"inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap border border-site-ink px-4 font-label text-xs font-medium tracking-[0.1em] text-site-ink uppercase transition-press hover:bg-site-ink hover:text-site-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:flex-none";

/**
 * Statistics consent banner (src/lib/consent.ts). Rendered by SiteShell only when a GTM container ID is saved in
 * Admin → SEO, so public pages without one load nothing extra. Not a modal: the page stays usable, and the two
 * choices have equal weight. While it shows, the page's scroll padding grows by its height so keyboard focus is
 * never hidden behind it (WCAG 2.4.11).
 */
export function ConsentBanner({ gtmId }: { gtmId: string }) {
	// "unknown" on the server and during hydration: the banner only appears once the browser has read the choice.
	const choice = useSyncExternalStore(subscribe, readConsent, () => "unknown" as const);
	const [reopened, setReopened] = useState(false);
	const open = choice === null || reopened;
	const ref = useRef<HTMLElement>(null);
	// Set when the footer button reopened the banner: focus moves into it, and back to the button when it closes.
	const returnTo = useRef<HTMLElement | null>(null);

	useEffect(() => {
		if (choice !== "granted") return;
		// Load when the browser is idle so the tag never competes with the page's own first paint.
		const run = () => loadGtm(gtmId);
		if ("requestIdleCallback" in window) {
			const id = window.requestIdleCallback(run, { timeout: 4000 });
			return () => window.cancelIdleCallback(id);
		}
		const id = setTimeout(run, 2000);
		return () => clearTimeout(id);
	}, [choice, gtmId]);

	// Withdrawn in another tab: GTM and Hotjar are still running here, so clear and reload this tab too (Sig 2026-12-29).
	useEffect(() => {
		if (choice === "denied" && isGtmLoaded()) {
			clearTrackingStorage();
			window.location.reload();
		}
	}, [choice]);

	useEffect(() => {
		const reopen = () => {
			returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			setReopened(true);
		};
		window.addEventListener(CONSENT_OPEN_EVENT, reopen);
		return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
	}, []);

	useEffect(() => {
		const el = ref.current;
		if (!open || !el) return;
		if (returnTo.current) el.focus();
		const root = document.documentElement;
		const ro = new ResizeObserver(() => (root.style.scrollPaddingBottom = `${el.offsetHeight}px`));
		ro.observe(el);
		return () => {
			ro.disconnect();
			root.style.scrollPaddingBottom = "";
		};
	}, [open]);

	const choose = useCallback(
		(next: ConsentChoice) => {
			const before = readConsent();
			saveConsent(next);
			setReopened(false);
			window.dispatchEvent(new Event(CHANGE_EVENT));
			returnTo.current?.focus();
			returnTo.current = null;
			if (next === "granted") {
				loadGtm(gtmId);
				return;
			}
			clearTrackingStorage();
			// GTM and Hotjar keep running once loaded: reload so they are gone right away.
			if (before === "granted") window.location.reload();
		},
		[gtmId],
	);

	if (!open) return null;
	return (
		<section
			ref={ref}
			tabIndex={-1}
			aria-labelledby="consent-title"
			className="fixed inset-x-0 bottom-0 z-40 border-t border-site-line-2 bg-site-surface text-site-ink outline-none print:hidden"
		>
			<div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
				<div className="min-w-0 flex-1 text-sm text-site-ink-2">
					<h2 id="consent-title" className="font-label text-xs font-medium tracking-[0.14em] text-site-ink uppercase">
						Statistics cookies
					</h2>
					<p className="mt-1">
						May we use Google Analytics and Hotjar to see how visitors use the site, so we can improve it? They set cookies, and Hotjar records
						visits (what you type into forms is hidden). No advertising. Your choice lasts 12 months and you can change it any time under Cookie
						settings at the bottom of every page.{" "}
						<Link href="/cookies" className="text-site-ink underline decoration-site-line-2 underline-offset-4 hover:decoration-current">
							Cookie policy
						</Link>
						{choice === "granted" || choice === "denied" ? (
							<span className="mt-1 block font-medium text-site-ink">Current choice: statistics {choice === "granted" ? "allowed" : "not allowed"}.</span>
						) : null}
					</p>
				</div>
				<div className="flex shrink-0 gap-2">
					<button type="button" className={button} onClick={() => choose("denied")}>
						No thanks
					</button>
					<button type="button" className={button} onClick={() => choose("granted")}>
						Allow statistics
					</button>
				</div>
			</div>
		</section>
	);
}

/** Footer link-style button that reopens the banner. */
export function CookieSettingsButton() {
	return (
		<button type="button" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))} className="text-left hover:text-site-ink hover:underline">
			Cookie settings
		</button>
	);
}
