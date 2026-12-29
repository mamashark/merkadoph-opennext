"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { track } from "@/lib/consent";
import { consentedAtLoad, EXPERIMENTS, getVariant } from "@/lib/experiments";
import { emph } from "./emph";

type Copy = { heading: string; lede: string };
const noSubscribe = () => () => {};

/**
 * The homepage contact section's heading and intro, A/B tested (`contact_copy`, src/lib/experiments.ts).
 * The server always renders the control (A); a visitor who had already consented when the page loaded and is in
 * variant B gets B at hydration. Usually the section is far below the fold by then; on a `/#contact` landing the swap
 * can be seen for a moment. Visitors who consent mid-page join on their next page load (see consentedAtLoad).
 * Sends `experiment_impression` once per page view, when the section is half on screen.
 */
export function ContactIntro({ eyebrow, a, b, eyebrowClass, ledeClass }: { eyebrow: string; a: Copy; b: Copy; eyebrowClass: string; ledeClass: string }) {
	// The answer can't change during this page load (consentedAtLoad is fixed, getVariant is sticky): nothing to subscribe to.
	const variant = useSyncExternalStore(noSubscribe, () => (consentedAtLoad() ? getVariant("contact_copy") : "a"), () => "a" as const);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el || !EXPERIMENTS.contact_copy.active || !consentedAtLoad()) return;
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				track("experiment_impression", { experiment_id: EXPERIMENTS.contact_copy.id, variant_id: variant });
				io.disconnect();
			},
			{ threshold: 0.5 },
		);
		io.observe(el);
		return () => io.disconnect();
	}, [variant]);

	const copy = variant === "b" ? b : a;
	return (
		<div ref={ref} data-variant={variant}>
			<p className={eyebrowClass}>{eyebrow}</p>
			<h2 id="contact-title">{emph(copy.heading)}</h2>
			<p className={ledeClass}>{copy.lede}</p>
		</div>
	);
}
