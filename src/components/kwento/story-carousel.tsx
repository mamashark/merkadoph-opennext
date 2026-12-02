"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import type { KwentoPhoto } from "@/lib/kwento-shared";
import { PhotoViewer } from "@/components/site/photo-viewer";
import { useSnapTrack } from "@/components/site/use-snap-track";

const BTN =
	"inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-site-line-2 bg-site-surface px-3 font-label text-sm text-site-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:border-site-line-2 aria-disabled:hover:text-site-ink";

/**
 * The story page's photos (spec v3 §5.1): one slide per view on the shared scroll-snap track (swipe and trackpad for
 * free, ← → / Home / End, buttons), a counter, the current slide's caption and credit, and a polite "Photo 2 of 6"
 * announcement after the visitor moves. Only the first slide loads eagerly (high priority). A slide's image is rendered
 * only once it is the current slide or next to it (Arvid m4): browsers don't reliably defer images that are off-screen
 * sideways inside a scroller, so a cold load fetches two photos, not the whole set. Without JavaScript every slide
 * falls back to a lazy <img> in <noscript>. Expand opens the viewer on the current slide; it comes back on the slide
 * the viewer ended on.
 * A single photo has no counter or arrows, but keeps Expand. Files are served as they are (unoptimized, Arvid B1).
 */
export function StoryCarousel({ photos, title }: { photos: KwentoPhoto[]; title: string }) {
	const { track, edges, active, measure, goTo, step, onKeyDown } = useSnapTrack(photos.length);
	const [viewer, setViewer] = useState<number | null>(null);
	const [moved, setMoved] = useState(false);
	const expand = useRef<HTMLButtonElement>(null);
	// Slides whose image has been rendered: the current one and its neighbours, kept once seen.
	const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0, 1]));
	// Adjusted while rendering (no effect): only when the current slide reaches a slide not rendered yet.
	if (!(seen.has(active - 1) && seen.has(active) && seen.has(active + 1))) setSeen(new Set([...seen, active - 1, active, active + 1]));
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
							{seen.has(i) ? (
								<Image
									src={p.url}
									alt={p.alt}
									fill
									unoptimized
									sizes="(min-width: 1024px) 640px, 100vw"
									className="object-contain"
									loading={i === 0 ? "eager" : "lazy"}
									fetchPriority={i === 0 ? "high" : undefined}
								/>
							) : (
								<>
									<span role="img" aria-label={p.alt || `Photo ${i + 1}`} className="js-only absolute inset-0" />
									<noscript>
									{/* eslint-disable-next-line @next/next/no-img-element -- no-JS fallback for a slide that isn't rendered yet */}
										<img src={p.url} alt={p.alt} loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
									</noscript>
								</>
							)}
						</div>
					</li>
				))}
			</ul>

			<button
				ref={expand}
				type="button"
				onClick={() => setViewer(active)}
				className="js-only absolute top-5 right-5 inline-flex min-h-11 items-center gap-2 bg-site-ink/85 px-3 font-label text-xs tracking-[0.08em] text-site-bg uppercase hover:bg-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:top-6 sm:right-6"
			>
				<Expand className="h-4 w-4" aria-hidden /> Expand
			</button>

			<p className="mx-1 mt-3 min-h-6 text-[0.9375rem] text-site-ink-2">{caption}</p>

			{many && (
				<div className="js-only mt-3 flex items-center justify-between gap-3">
					<button type="button" className={BTN} onClick={() => edges.start || (setMoved(true), step(-1))} aria-disabled={edges.start} aria-label="Previous photo">
						<ChevronLeft className="h-5 w-5" aria-hidden />
					</button>
					<span className="font-label text-sm text-site-muted tabular-nums" aria-hidden>
						{active + 1} / {photos.length}
					</span>
					<button type="button" className={BTN} onClick={() => edges.end || (setMoved(true), step(1))} aria-disabled={edges.end} aria-label="Next photo">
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
