"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A horizontal scroll-snap track driven by buttons and keys (shared by the blog's PhotoRow and the Kwentong Sari-Sari
 * story carousel; spec m8: one swipe behaviour, not two). Native scrolling gives swipe and trackpad for free; this adds
 * where the track is (`edges`, the position `bar`, the `active` item at the start edge) and moves it (`goTo`, `step`,
 * ← → / Home / End via `onKeyDown`). Smooth scrolling is skipped with prefers-reduced-motion.
 */
export function useSnapTrack(count: number) {
	const track = useRef<HTMLUListElement>(null);
	const [edges, setEdges] = useState({ start: true, end: count <= 1 });
	const [bar, setBar] = useState({ left: 0, width: 100 });
	const [active, setActive] = useState(0);
	/** Where a button or key press last sent the track, until the scroll gets there: a fast double press moves two items. */
	const target = useRef<number | null>(null);
	const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

	/** The item nearest the start edge, read from the layout. */
	const nearest = useCallback(() => {
		const el = track.current;
		if (!el) return 0;
		const items = [...el.children] as HTMLElement[];
		const x = el.scrollLeft + el.offsetLeft;
		return items.reduce((best, it, i) => (Math.abs(it.offsetLeft - x) < Math.abs((items[best]?.offsetLeft ?? 0) - x) ? i : best), 0);
	}, []);

	const measure = useCallback(() => {
		const el = track.current;
		if (!el) return;
		const max = el.scrollWidth - el.clientWidth;
		setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2 });
		setActive(target.current ?? nearest());
		// Arrived (or the visitor scrolled themselves): read the position from the track again.
		clearTimeout(settle.current);
		settle.current = setTimeout(() => {
			target.current = null;
			setActive(nearest());
		}, 150);
		const width = el.scrollWidth ? (el.clientWidth / el.scrollWidth) * 100 : 100;
		setBar({ width, left: max > 0 ? (el.scrollLeft / max) * (100 - width) : 0 });
	}, [nearest]);

	useEffect(() => {
		const el = track.current;
		if (!el) return;
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(el);
		return () => {
			ro.disconnect();
			clearTimeout(settle.current);
		};
	}, [measure]);

	/** Scroll so item `i` starts at the track's start edge. */
	const goTo = useCallback(
		(i: number, opts: { instant?: boolean } = {}) => {
			const el = track.current;
			const to = Math.max(0, Math.min(count - 1, i));
			const item = el?.children[to] as HTMLElement | undefined;
			if (!el || !item) return;
			target.current = to;
			setActive(to);
			const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
			el.scrollTo({ left: item.offsetLeft - el.offsetLeft, behavior: opts.instant || reduce ? "auto" : "smooth" });
		},
		[count],
	);
	const current = useCallback(() => target.current ?? nearest(), [nearest]);
	const step = useCallback((dir: 1 | -1) => goTo(current() + dir), [goTo, current]);

	const onKeyDown = useCallback(
		(e: React.KeyboardEvent) => {
			const to = { ArrowLeft: current() - 1, ArrowRight: current() + 1, Home: 0, End: count - 1 }[e.key];
			if (to === undefined) return;
			e.preventDefault();
			goTo(to);
		},
		[current, goTo, count],
	);

	return { track, edges, bar, active, measure, goTo, step, onKeyDown };
}
