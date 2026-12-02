"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/ui";

const SLIDE_MS = 4500;

/** One photo in the viewer. `width`/`height` are the real pixel size when known (unoptimized files). */
export type ViewerItem = { url: string; thumbUrl?: string; alt: string; caption?: string; credit?: string; width?: number; height?: number };

/**
 * The real pixel size of a loaded next/image (sizes="100vw"). naturalWidth is divided by the srcset density
 * (requested width ÷ viewport width), and the optimizer returns the original when it's smaller than requested,
 * so multiply the density back in.
 */
function realSize(el: HTMLImageElement) {
	const requested = Number(new URL(el.currentSrc || el.src, location.href).searchParams.get("w")) || 0;
	const density = requested && window.innerWidth ? requested / window.innerWidth : 1;
	return { w: Math.round(el.naturalWidth * density), h: Math.round(el.naturalHeight * density) };
}

/**
 * Whether a point is on the visible photo, not on the empty bands of a `fill` + object-contain <img> (Arvid M1):
 * the photo is the natural shape scaled to fit the box, centred.
 */
function onPhoto(img: HTMLImageElement, x: number, y: number) {
	const r = img.getBoundingClientRect();
	const nw = img.naturalWidth;
	const nh = img.naturalHeight;
	if (!nw || !nh) return true; // not loaded yet: treat the whole box as the photo
	const scale = Math.min(r.width / nw, r.height / nh);
	const w = nw * scale;
	const h = nh * scale;
	const left = r.left + (r.width - w) / 2;
	const top = r.top + (r.height - h) / 2;
	return x >= left && x <= left + w && y >= top && y <= top + h;
}

const CONTROL =
	"grid min-h-12 min-w-12 place-items-center border border-white/30 bg-black/45 text-white transition-colors hover:border-white hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Full-screen photo viewer (generalised from the portfolio lightbox; spec v3 §5.2). Built on the native <dialog>
 * (modal: background inert, focus kept inside, Escape closes). Square controls; previous/next buttons, ← → / Home /
 * End keys, swipe (every swipe also has a button), thumbnails with aria-current, an optional slideshow. Photos are
 * shown whole and never larger than their real size. `unoptimized` serves the files as they are (kwento photos are
 * final-size WebP: no /_next/image copy, Arvid B1). On close, focus goes back to `opener` explicitly (Safari).
 */
export function PhotoViewer({
	items,
	title,
	index,
	onIndex,
	onClose,
	unoptimized = false,
	slideshow = false,
	opener,
}: {
	items: ViewerItem[];
	title: string;
	index: number | null;
	onIndex: (i: number) => void;
	onClose: () => void;
	unoptimized?: boolean;
	slideshow?: boolean;
	opener?: React.RefObject<HTMLElement | null>;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	const thumbs = useRef<Array<HTMLButtonElement | null>>([]);
	const [playing, setPlaying] = useState(false);
	/** Real size of the shown photo, to cap the display size (the optimizer never enlarges). */
	const [natural, setNatural] = useState<{ url: string; w: number; h: number } | null>(null);
	const swipeX = useRef<number | null>(null);
	/** Set by a swipe, so the click that ends it doesn't count as a click on the backdrop. */
	const swiped = useRef(false);
	const open = index !== null;
	const count = items.length;

	const go = useCallback((by: number) => index !== null && onIndex((index + by + count) % count), [index, count, onIndex]);

	// Open/close the native dialog and lock page scroll while it's open.
	useEffect(() => {
		const dialog = ref.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			document.documentElement.style.overflow = "hidden";
		}
		if (!open && dialog.open) dialog.close();
	}, [open]);

	// Never leave the page scroll-locked (e.g. if the viewer unmounts while open).
	useEffect(() => () => void (document.documentElement.style.overflow = ""), []);

	// Stop the slideshow whenever the viewer closes (state adjusted during render, as React recommends, not in an effect).
	const [wasOpen, setWasOpen] = useState(open);
	if (open !== wasOpen) {
		setWasOpen(open);
		if (!open) setPlaying(false);
	}

	useEffect(() => {
		if (!slideshow || !open || !playing || count < 2) return;
		const t = window.setTimeout(() => go(1), SLIDE_MS);
		return () => window.clearTimeout(t);
	}, [slideshow, open, playing, index, count, go]);

	// Keep the active thumbnail in view; instantly with prefers-reduced-motion (Ally 2).
	useEffect(() => {
		if (index === null) return;
		const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
		thumbs.current[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior });
	}, [index]);

	const img = index !== null ? items[index] : null;
	const known = img && unoptimized && img.width && img.height ? { url: img.url, w: img.width, h: img.height } : null;
	const size = known ?? (natural?.url === img?.url ? natural : null);
	const caption = img ? [img.caption, img.credit && `Photo: ${img.credit}`].filter(Boolean).join(" · ") : "";

	return (
		<dialog
			ref={ref}
			aria-label={`${title}: photo viewer`}
			onClose={() => {
				document.documentElement.style.overflow = "";
				onClose();
				opener?.current?.focus();
			}}
			onKeyDown={(e) => {
				if (e.key === "ArrowRight") go(1);
				else if (e.key === "ArrowLeft") go(-1);
				else if (e.key === "Home" && count > 1) onIndex(0);
				else if (e.key === "End" && count > 1) onIndex(count - 1);
				else if (slideshow && e.key === " " && e.target === e.currentTarget) {
					e.preventDefault();
					setPlaying((p) => !p);
				}
			}}
			// A click on the empty area around the photo closes the viewer (Quinn Q2): anything but the photo itself, a
			// control, the title bar text, the caption or the thumbnails. The layout wrappers fill the dialog, so a target
			// check alone never matched.
			// A new press starts fresh: a touch swipe often fires no click, so the flag can't wait for one (Arvid m1).
			onPointerDown={() => (swiped.current = false)}
			onClick={(e) => {
				if (swiped.current) return void (swiped.current = false);
				const t = e.target as Element;
				if (t.closest("button, a, input, p, [data-viewer-keep]")) return;
				// The <img> box includes the empty bands beside or above the photo (fill + object-contain): only the photo counts.
				if (t instanceof HTMLImageElement && onPhoto(t, e.clientX, e.clientY)) return;
				ref.current?.close();
			}}
			className="m-0 h-dvh max-h-none w-screen max-w-none bg-stone-950/95 p-0 text-white backdrop:bg-black/70"
		>
			{img && (
				<div className="flex h-full flex-col">
					<div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
						<p className="min-w-0 truncate font-label text-sm text-stone-300">
							<span className="font-semibold text-white">{title}</span>
							<span className="ml-2 tabular-nums" aria-live="polite">
								{index! + 1} / {count}
							</span>
						</p>
						<div className="flex shrink-0 items-center gap-2">
							{slideshow && count > 1 && (
								<button type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={playing} aria-label={playing ? "Pause slideshow" : "Play slideshow"} className={CONTROL}>
									{playing ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}
								</button>
							)}
							<button type="button" onClick={() => ref.current?.close()} aria-label="Close photo viewer" autoFocus className={CONTROL}>
								<X className="h-6 w-6" aria-hidden />
							</button>
						</div>
					</div>

					<div
						className="relative min-h-0 flex-1 touch-pan-y select-none"
						onPointerDown={(e) => (swipeX.current = e.clientX)}
						onPointerUp={(e) => {
							if (swipeX.current === null) return;
							const dx = e.clientX - swipeX.current;
							swipeX.current = null;
							if (Math.abs(dx) > 50) {
								swiped.current = true;
								go(dx < 0 ? 1 : -1);
							}
						}}
						// A native image drag (Safari, mouse) ends without pointerup: forget the start so the next click isn't a swipe (Quinn Q7).
						onPointerCancel={() => (swipeX.current = null)}
						onDragStart={(e) => {
							e.preventDefault();
							swipeX.current = null;
						}}
					>
						<div className="absolute inset-0 flex items-center justify-center">
							<div className={cn("relative h-full w-full transition-opacity duration-200", size ? "opacity-100" : "opacity-0")} style={size ? { maxWidth: size.w, maxHeight: size.h } : undefined}>
								<Image
									key={img.url}
									src={img.url}
									alt={img.alt || `${title}: photo ${index! + 1}`}
									fill
									sizes="100vw"
									className="object-contain"
									draggable={false}
									priority
									// The optimiser keeps one frame of an animated GIF (and the local preview returns 500 for it, B27): serve the original.
									unoptimized={unoptimized || /\.gif(\?|$)/i.test(img.url)}
									onLoad={(e) => !known && setNatural({ url: img.url, ...realSize(e.currentTarget) })}
									// Never leave the photo hidden: on an error, show the frame without a size cap.
									onError={() => setNatural({ url: img.url, w: 100000, h: 100000 })}
								/>
							</div>
						</div>
						{count > 1 && (
							<>
								<button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={cn(CONTROL, "absolute top-1/2 left-2 -translate-y-1/2 sm:left-4")}>
									<ChevronLeft className="h-6 w-6" aria-hidden />
								</button>
								<button type="button" onClick={() => go(1)} aria-label="Next photo" className={cn(CONTROL, "absolute top-1/2 right-2 -translate-y-1/2 sm:right-4")}>
									<ChevronRight className="h-6 w-6" aria-hidden />
								</button>
							</>
						)}
					</div>

					<div data-viewer-keep="" className="mx-auto w-full max-w-3xl px-4 pt-3 text-center text-sm leading-relaxed text-stone-200 sm:px-6" aria-live="polite">
						{caption || img.alt}
					</div>

					{count > 1 && (
						<ul data-viewer-keep="" className="mx-auto flex max-w-full gap-2 overflow-x-auto px-4 py-3 sm:px-6" aria-label="All photos">
							{items.map((t, i) => (
								<li key={`${t.url}-${i}`} className="shrink-0">
									<button
										ref={(el) => void (thumbs.current[i] = el)}
										type="button"
										onClick={() => onIndex(i)}
										aria-label={`Show photo ${i + 1}${t.alt ? `: ${t.alt}` : ""}`}
										aria-current={i === index ? "true" : undefined}
										className={cn(
											"relative block h-14 w-20 overflow-hidden border-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
											i === index ? "border-white opacity-100" : "border-transparent opacity-55 hover:opacity-90",
										)}
									>
										<Image src={t.thumbUrl ?? t.url} alt="" fill sizes="80px" className="object-cover" unoptimized={unoptimized} />
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			)}
		</dialog>
	);
}
