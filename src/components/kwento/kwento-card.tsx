import { getImageProps } from "next/image";
import Link from "next/link";
import { DEFAULT_CREDIT, KIND_LABEL, kwentoPath, type KwentoKind, type KwentoPhoto } from "@/lib/kwento-shared";
import { thumbSizeOf } from "@/lib/kwento-photos";
import { formatPartialDate } from "@/lib/datetime";
import { cn } from "@/lib/ui";
import s from "./kwento.module.css";

/** What a card needs: the public card fields (a KwentoCard from src/lib/kwento.ts, or the admin preview's draft). */
export type CardStory = {
	slug: string;
	title: string;
	body: string;
	language: string;
	kind: KwentoKind;
	photo_count: number;
	story_date: string | null;
	date_precision: "day" | "month" | "year" | "none";
	credit_name: string | null;
	sign_off: string | null;
	cover: KwentoPhoto | null;
};

export const storyDate = (c: Pick<CardStory, "story_date" | "date_precision">) => formatPartialDate(c.story_date, c.date_precision, "Undated");
export const creditLine = (c: Pick<CardStory, "credit_name">) => `By ${c.credit_name?.trim() || DEFAULT_CREDIT}`;

/**
 * The cover as a responsive, unoptimized image (spec §5.4, Arvid B1/m9): `srcSet` lists the thumbnail and the slide at
 * their real stored widths (a tall photo's slide is narrower than 1200), with width and height set (no layout shift).
 * The box keeps the photo's own shape between 4:5 and 4:3, cropped to fill.
 */
export function CoverImage({ photo, alt, sizes, priority = false, className }: { photo: KwentoPhoto; alt: string; sizes: string; priority?: boolean; className?: string }) {
	const thumb = thumbSizeOf(photo);
	const { props } = getImageProps({ src: photo.thumb_url, alt, width: thumb.width, height: thumb.height, unoptimized: true, loading: priority ? "eager" : "lazy", fetchPriority: priority ? "high" : "auto" });
	const ratio = Math.min(4 / 3, Math.max(4 / 5, photo.width / photo.height));
	return (
		<span className={cn(s.photo, "block", className)} style={{ aspectRatio: String(ratio) }}>
			{/* eslint-disable-next-line @next/next/no-img-element -- getImageProps + a srcSet of the two stored sizes (spec §5.4), served unoptimized */}
			<img {...props} alt={alt} srcSet={`${photo.thumb_url} ${thumb.width}w, ${photo.url} ${photo.width}w`} sizes={sizes} />
		</span>
	);
}

const WALL_SIZES = "(min-width: 1024px) 360px, (min-width: 640px) 45vw, 92vw";

/**
 * One story on the wall, in the related list and in the admin preview. The card follows the content (spec §2):
 * Polaroid (photos), karatula (≤ 25 words) or resibo (26–150 words). The whole card is clickable, but only the heading
 * is the link (the ContentCard pattern, Arvid M2): its ::after is stretched over the card, so a screen reader's link
 * list and each Tab stop read the title, not the whole story. A one-liner's heading is visually hidden: the heading is
 * laid over the card and its link holds a sr-only title. `href={null}` renders the card without a link (admin preview). The story's own language is
 * set on its text (spec m5).
 */
export function KwentoCardView({
	story,
	href = kwentoPath(story.slug),
	headingLevel = "h3",
	priority = false,
	index = 0,
}: {
	story: CardStory;
	href?: string | null;
	headingLevel?: "h2" | "h3";
	priority?: boolean;
	/** Position on the wall: alternates the tape colour. */
	index?: number;
}) {
	const H = headingLevel;
	const date = storyDate(story);
	const wrap = (className: string, children: React.ReactNode) =>
		href ? <article className={cn(s.card, className)}>{children}</article> : <div className={cn(s.card, className)}>{children}</div>;
	/** The heading's content: a stretched link when the card links somewhere. */
	const title = (text: React.ReactNode) =>
		href ? (
			<Link href={href} className={s.cardLink}>
				{text}
			</Link>
		) : (
			text
		);
	const tape = <span className={cn(s.tape, index % 2 === 1 && s.tape2)} aria-hidden />;

	if (story.kind === "photo") {
		const many = story.photo_count > 1;
		return wrap(
			cn(s.polaroid, many && s.stack),
			<>
				{many && tape}
				{story.cover ? (
					<span className="relative block">
						<CoverImage photo={story.cover} alt={story.cover.alt} sizes={WALL_SIZES} priority={priority} />
						{many && <span className={cn(s.badge, s.mono)}>{story.photo_count} photos</span>}
					</span>
				) : (
					<span className={cn(s.photo, "weave block aspect-[4/3]")} aria-hidden />
				)}
				<H className="mx-1 mt-3.5 mb-1 font-display text-xl leading-tight font-bold">{title(story.title)}</H>
				{story.body && (
					<span lang={story.language} className="mx-1 line-clamp-2 text-[0.9375rem] text-site-muted">
						{story.body}
					</span>
				)}
				<span className="sr-only">
					{KIND_LABEL.photo}, {story.photo_count} {story.photo_count === 1 ? "photo" : "photos"}
				</span>
			</>,
		);
	}

	if (story.kind === "oneliner") {
		return wrap(
			s.karatula,
			<>
				{tape}
				{href ? (
					// Out of the flex flow (the sign's text stays where it was): the heading itself covers the card.
					<H className="absolute inset-0 z-[2] m-0">
						<Link href={href} className={cn(s.cardLink, "block h-full")}>
							<span className="sr-only">{story.title}</span>
						</Link>
					</H>
				) : (
					<H className="sr-only">{story.title}</H>
				)}
				<q lang={story.language} className={s.signText}>
					{story.body}
				</q>
				<span className={cn(s.by, s.mono)}>
					<span>{creditLine(story)}</span>
					<span>{date}</span>
				</span>
				<span className="sr-only">{KIND_LABEL.oneliner}</span>
			</>,
		);
	}

	return wrap(
		s.resibo,
		<>
			<span className={cn(s.receiptMeta, s.mono)}>
				<span>{KIND_LABEL.note}</span>
				<span>{date}</span>
			</span>
			<H className="mb-2.5 font-display text-[1.375rem] leading-tight font-bold">{title(story.title)}</H>
			<span lang={story.language} className="mb-3.5 line-clamp-6 block">
				{story.body}
			</span>
			<span className={cn(s.mono, "mb-3.5 block text-site-ink-2")}>{creditLine(story)}</span>
			<span className={cn(s.receiptFoot, s.mono, "block")}>Salamat sa kwento • Merkado PH</span>
		</>,
	);
}

/** The wall grid (1 / 2 / 3 columns). Cards in DOM order = reading order. */
export function KwentoWall({ stories, label, priorityFirst = 0, headingLevel = "h3" }: { stories: CardStory[]; label: string; priorityFirst?: number; headingLevel?: "h2" | "h3" }) {
	return (
		<ul className={s.wall} aria-label={label}>
			{stories.map((story, i) => (
				<li key={story.slug}>
					<KwentoCardView story={story} priority={i < priorityFirst} index={i} headingLevel={headingLevel} />
				</li>
			))}
		</ul>
	);
}
