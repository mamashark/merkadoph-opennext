"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { readConsent, subscribeConsent, track } from "@/lib/consent";
import { EXPERIMENTS, getVariant } from "@/lib/experiments";
import { emph } from "./emph";

type Copy = { heading: string; lede: string };

/**
 * The homepage contact section's heading and intro, A/B tested (`contact_copy`, src/lib/experiments.ts).
 * The server always renders the control (A); a consented visitor in variant B gets B after hydration. The section is
 * the last on the page, so the swap happens long before anyone scrolls to it (no visible flicker or layout shift).
 * Sends `experiment_impression` once, when the section is half on screen.
 */
export function ContactIntro({ eyebrow, a, b, eyebrowClass, ledeClass }: { eyebrow: string; a: Copy; b: Copy; eyebrowClass: string; ledeClass: string }) {
	const variant = useSyncExternalStore(subscribeConsent, () => getVariant("contact_copy"), () => "a" as const);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el || !EXPERIMENTS.contact_copy.active || readConsent() !== "granted") return;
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
