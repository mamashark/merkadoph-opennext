"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OUR_STORY } from "@/lib/our-story-content";
import styles from "./our-story.module.css";

const { hotspots, image } = OUR_STORY;
const STEP_MS = 3200;
const ZOOM = 1.8;

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
	const mq = window.matchMedia(REDUCED);
	mq.addEventListener("change", cb);
	return () => mq.removeEventListener("change", cb);
};
/** The server and the first paint assume reduced motion (no tour), so nothing moves before the page knows the visitor's setting. */
const usePrefersReducedMotion = () =>
	useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => true);
const noopSubscribe = () => () => {};
const useHydrated = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

/**
 * The tindahan picture with its seven points, a native <dialog> for each, and a guided tour.
 * A point shows its title pill on hover, focus and during the tour (which zooms to each point in turn); a click opens
 * its dialog (Esc or Close shuts it, focus returns to the point). The tour pauses while the visitor hovers or focuses
 * the picture or has a dialog open, has a Pause/Play button, and is off (no zoom, no pulsing) under
 * prefers-reduced-motion until Play is pressed.
 * `kwento` maps a hotspot id to its Kwentong Sari-Sari story: the dialog then shows "Kwento about this →" (spec v3 §5.3).
 */
export function Tindahan({ kwento = {} }: { kwento?: Partial<Record<string, string>> }) {
	const hydrated = useHydrated();
	const reduced = usePrefersReducedMotion();
	// "auto" follows the visitor's motion setting; Pause/Play overrides it.
	const [choice, setChoice] = useState<"auto" | "play" | "pause">("auto");
	const running = choice === "auto" ? !reduced : choice === "play";
	const [tourIdx, setTourIdx] = useState(-1); // -1 = the whole store
	const [stageActive, setStageActive] = useState(false); // pointer over the picture, or focus inside it
	const [hovered, setHovered] = useState<number | null>(null);
	const [current, setCurrent] = useState(0); // the point whose dialog was opened last
	const [dlgOpen, setDlgOpen] = useState(false);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const spotRefs = useRef<(HTMLButtonElement | null)[]>([]);

	const openDialog = (i: number) => {
		setCurrent(i);
		setDlgOpen(true);
		dialogRef.current?.showModal();
	};
	const onDialogClose = () => {
		setDlgOpen(false);
		spotRefs.current[current]?.focus();
	};

	const touring = running && !stageActive && !dlgOpen;
	useEffect(() => {
		if (!touring) return;
		const t = setInterval(() => setTourIdx((i) => (i + 1 >= hotspots.length ? -1 : i + 1)), STEP_MS);
		return () => clearInterval(t);
	}, [touring]);

	const tourPoint = touring && tourIdx >= 0 ? tourIdx : null;
	const shown = hovered ?? tourPoint;
	const zoomed = tourPoint !== null && !reduced ? hotspots[tourPoint] : null;
	let sceneStyle: React.CSSProperties | undefined;
	if (zoomed) {
		const z = ("zoom" in zoomed && zoomed.zoom) || ZOOM;
		const at = ("at" in zoomed && zoomed.at) || zoomed;
		const max = ((1 - 1 / z) / 2) * 100;
		const c = (v: number) => Math.max(-max, Math.min(max, v));
		sceneStyle = { transform: `scale(${z}) translate(${c(50 - at.x)}%, ${c(50 - at.y)}%)` };
	}

	return (
		<div>
			<div
				className={styles.stage}
				data-running={running ? "true" : "false"}
				onPointerEnter={() => setStageActive(true)}
				onPointerLeave={() => setStageActive(false)}
				onFocus={() => setStageActive(true)}
				onBlur={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget)) setStageActive(false);
				}}
			>
				<div className={styles.scene} style={sceneStyle}>
					{/* The file is final-size WebP: served as it is, no optimiser re-encode (BtB-9). */}
					<Image src={image.src} alt={image.alt} width={image.width} height={image.height} unoptimized preload fetchPriority="high" className={styles.art} />
					{/* Only once hydrated: without JS the buttons would do nothing; the list under the picture carries the content. */}
					{hydrated &&
						hotspots.map((h, i) => (
						<button
							key={h.id}
							type="button"
							className={styles.spot}
							data-on={shown === i ? "true" : undefined}
							style={{ left: `${h.x}%`, top: `${h.y}%` }}
							ref={(el) => {
								spotRefs.current[i] = el;
							}}
							aria-label={h.title}
							aria-haspopup="dialog"
							onPointerEnter={() => setHovered(i)}
							onPointerLeave={() => setHovered((c) => (c === i ? null : c))}
							onFocus={() => setHovered(i)}
							onBlur={() => setHovered((c) => (c === i ? null : c))}
							onClick={() => openDialog(i)}
						/>
					))}
				</div>
				{/* The label pill. Decorative: the same words are on the buttons and in the list under the picture. */}
				<p className={styles.pill} data-on={shown !== null ? "true" : undefined} aria-hidden="true">
					{shown !== null ? hotspots[shown].title : ""}
				</p>
			</div>
			<dialog
				ref={dialogRef}
				className={styles.dialog}
				aria-labelledby="our-story-dialog-title"
				onClose={onDialogClose}
				onClick={(e) => {
					if (e.target === e.currentTarget) e.currentTarget.close();
				}}
			>
				{/* The padding lives on this wrapper, so a click beside the text isn't a click on the <dialog> (which would close it). */}
				<div className={styles.dialogBody}>
					<h2 id="our-story-dialog-title">{hotspots[current].title}</h2>
					<p>{hotspots[current].text}</p>
					<form method="dialog">
						{kwento[hotspots[current].id] && (
							<Link href={kwento[hotspots[current].id]!} className={styles.kwentoLink}>
								Kwento about this →
							</Link>
						)}
						<button type="submit" className={styles.ctl}>
							Close
						</button>
					</form>
				</div>
			</dialog>
			{/* Always rendered with its height reserved, so the button appearing after hydration doesn't move the page. */}
			<div className={styles.controls}>
				{hydrated && (
					<button type="button" className={styles.ctl} onClick={() => setChoice(running ? "pause" : "play")}>
						{running ? "Pause tour" : "Play tour"}
					</button>
				)}
			</div>
		</div>
	);
}
