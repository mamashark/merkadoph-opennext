"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import type { KwentoPhoto } from "@/lib/kwento-shared";
import { PhotoViewer } from "@/components/site/photo-viewer";
import { useSnapTrack } from "@/components/site/use-snap-track";

const BTN =
	"inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-site-line-2 bg-site-surface px-3 font-label text-sm text-site-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40 disabled:hover:border-site-line-2 disabled:hover:text-site-ink";

/**
 * The story page's photos (spec v3 §5.1): one slide per view on the shared scroll-snap track (swipe and trackpad for
 * free, ← → / Home / End, buttons), a counter, the current slide's caption and credit, and a polite "Photo 2 of 6"
 * announcement after the visitor moves. The first slide is the priority image, the second loads eagerly, the rest
 * lazily. Expand opens the viewer on the current slide; it comes back on the slide the viewer ended on.
 * A single photo has no counter or arrows, but keeps Expand. Files are served as they are (unoptimized, Arvid B1).
 */
export function StoryCarousel({ photos, title }: { photos: KwentoPhoto[]; title: string }) {
	const { track, edges, active, measure, goTo, step, onKeyDown } = useSnapTrack(photos.length);
	const [viewer, setViewer] = useState<number | null>(null);
	const [moved, setMoved] = useState(false);
	const expand = useRef<HTMLButtonElement>(null);
	const many = photos.length > 1;
	const current = photos[Math.min(active, photos.length - 1)];
	if (!current) return null;
	const caption = [current.caption, current.credit && `Photo: ${current.credit}`].filter(Boolean).join(" · ");

	return (
		<div className="relative border border-site-line bg-site-surface p-3 shadow-sm sm:p-4" role="group" aria-roledescription="carousel" aria-label={`Photos: ${title}`}>
			<ul
				ref={track}
				onScroll={() => {
					measure();
					if (!moved) setMoved(true);
				}}
				tabIndex={many ? 0 : undefined}
				aria-label={many ? `${photos.length} photos. Use the left and right arrow keys.` : undefined}
				onKeyDown={(e) => {
					setMoved(true);
					onKeyDown(e);
				}}
				className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
			>
				{photos.map((p, i) => (
					<li key={p.url} className="w-full shrink-0 snap-start" aria-roledescription="slide" aria-label={`${i + 1} of ${photos.length}`}>
						<div className="relative aspect-[4/3] bg-site-sunken">
							<Image
								src={p.url}
								alt={p.alt}
								fill
								unoptimized
								sizes="(min-width: 1024px) 640px, 100vw"
								className="object-contain"
								priority={i === 0}
								loading={i === 0 ? undefined : i === 1 ? "eager" : "lazy"}
							/>
						</div>
					</li>
				))}
			</ul>

			<button
				ref={expand}
				type="button"
				onClick={() => setViewer(active)}
				aria-label="Open photo viewer"
				className="absolute top-5 right-5 inline-flex min-h-11 items-center gap-2 bg-site-ink/85 px-3 font-label text-xs tracking-[0.08em] text-site-bg uppercase hover:bg-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:top-6 sm:right-6"
			>
				<Expand className="h-4 w-4" aria-hidden /> Expand
			</button>

			<p className="mx-1 mt-3 min-h-6 text-[0.9375rem] text-site-ink-2">{caption}</p>

			{many && (
				<div className="mt-3 flex items-center justify-between gap-3">
					<button type="button" className={BTN} onClick={() => (setMoved(true), step(-1))} disabled={edges.start} aria-label="Previous photo">
						<ChevronLeft className="h-5 w-5" aria-hidden />
					</button>
					<span className="font-label text-sm text-site-muted tabular-nums" aria-hidden>
						{active + 1} / {photos.length}
					</span>
					<button type="button" className={BTN} onClick={() => (setMoved(true), step(1))} disabled={edges.end} aria-label="Next photo">
						<ChevronRight className="h-5 w-5" aria-hidden />
					</button>
				</div>
			)}
			<p className="sr-only" aria-live="polite">
				{many && moved ? `Photo ${active + 1} of ${photos.length}` : ""}
			</p>

			<PhotoViewer
				items={photos.map((p) => ({ url: p.url, thumbUrl: p.thumb_url, alt: p.alt, caption: p.caption, credit: p.credit, width: p.width, height: p.height }))}
				title={title}
				index={viewer}
				onIndex={setViewer}
				onClose={() => {
					if (viewer !== null && viewer !== active) goTo(viewer, { instant: true });
					setViewer(null);
				}}
				opener={expand}
				unoptimized
			/>
		</div>
	);
}

/** A tiny client island: copies the story's link, or shows it to copy by hand when the clipboard isn't available. */
export function CopyStoryLink({ url, className }: { url: string; className?: string }) {
	const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
	return (
		<div className={className}>
			<button
				type="button"
				onClick={async () => {
					try {
						if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
						await navigator.clipboard.writeText(url);
						setState("copied");
					} catch {
						setState("manual");
					}
				}}
				className="inline-flex min-h-11 items-center justify-center border border-site-ink bg-site-ink px-4 font-label text-sm text-site-bg transition-colors hover:bg-transparent hover:text-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				{state === "copied" ? "Link copied ✓" : "Copy story link"}
			</button>
			<p className="sr-only" aria-live="polite">
				{state === "copied" ? "Story link copied" : ""}
			</p>
			{state === "manual" && (
				<label className="mt-3 block text-sm text-site-ink-2">
					Copy this link:
					<input
						readOnly
						value={url}
						onFocus={(e) => e.currentTarget.select()}
						autoFocus
						className="mt-1 block min-h-11 w-full border border-site-line-2 bg-site-surface px-3 font-label text-xs text-site-ink focus-visible:outline-2 focus-visible:outline-accent"
					/>
				</label>
			)}
		</div>
	);
}
