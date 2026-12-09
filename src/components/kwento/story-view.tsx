import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DEFAULT_CREDIT, KIND_LABEL, kwentoLanguageLabel, type KwentoPhoto } from "@/lib/kwento-shared";
import { cn } from "@/lib/ui";
import { StoryCarousel } from "./story-carousel-lazy";
import { CopyStoryLink } from "./copy-story-link";
import { KwentoWall, storyDate, type CardStory } from "./kwento-card";
import s from "./kwento.module.css";

export type StoryViewData = CardStory & { translation: string | null; tags: string[]; photos: KwentoPhoto[] };

const LABEL = "font-label text-xs font-medium tracking-[0.14em] uppercase";
const BTN =
	"inline-flex min-h-11 items-center justify-center border border-site-line-2 bg-site-surface px-4 font-label text-sm text-site-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * The story page body (spec v3 §3), shared by /kwentong-sari-sari/[slug] and the admin preview. Photo stories: the
 * carousel beside the text. Text stories: the karatula or resibo as paper, with the attribution, tags and actions
 * beside it. The original text has lang={language}; the English translation lang="en" (spec m5). The credit is shown
 * here only, never in structured data or the share preview (Dana m3).
 */
export function StoryView({ story, shareUrl, related = [] }: { story: StoryViewData; shareUrl: string | null; related?: CardStory[] }) {
	const date = storyDate(story);
	const credit = story.credit_name?.trim() || DEFAULT_CREDIT;
	const photoCredits = [...new Set(story.photos.map((p) => p.credit.trim()).filter(Boolean))];
	const translation = story.language !== "en" && story.translation ? story.translation : null;
	const tags = story.tags.filter((t) => t.toLowerCase() !== "sample");

	const attribution = (
		<p className={cn("flex flex-wrap gap-x-5 gap-y-1 text-site-muted", LABEL)}>
			<span>By {credit}</span>
			<span>{date}</span>
			{story.language !== "en" && <span>{kwentoLanguageLabel(story.language)}</span>}
			{photoCredits.length > 0 && <span>Photos: {photoCredits.join(", ")}</span>}
		</p>
	);
	const signOff = story.sign_off?.trim() ? <p className="mt-4 font-display text-lg font-bold">{story.sign_off}</p> : null;
	const extras = (
		<>
			{tags.length > 0 && (
				<ul className="mt-6 flex flex-wrap gap-2" aria-label="Tags">
					{tags.map((t) => (
						<li key={t}>
							<Link
								href={`/kwentong-sari-sari?${new URLSearchParams({ tag: t })}`}
								className="inline-flex min-h-11 items-center px-3.5 font-label text-xs text-site-ink [background:var(--kwento-tape)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
							>
								{t}
							</Link>
						</li>
					))}
				</ul>
			)}
			<div className="mt-7 flex flex-wrap items-start gap-3">
				{shareUrl && <CopyStoryLink url={shareUrl} />}
				<Link href="/kwentong-sari-sari" className={BTN}>
					Browse all stories
				</Link>
			</div>
		</>
	);

	return (
		<>
			<Link href="/kwentong-sari-sari" className={cn("inline-flex min-h-11 items-center gap-1.5 text-site-muted hover:text-site-ink", LABEL)}>
				<ArrowLeft className="h-4 w-4" aria-hidden /> All stories
			</Link>

			{story.kind === "photo" ? (
				<article className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
					<div>{story.photos.length > 0 ? <StoryCarousel photos={story.photos} title={story.title} /> : <div className="weave aspect-[4/3]" aria-hidden />}</div>
					<div>
						<p className={cn("kicker-mark text-accent", LABEL)}>{KIND_LABEL.photo}</p>
						<h1 className="mt-3 mb-4 font-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-extrabold tracking-tight text-balance">{story.title}</h1>
						{attribution}
						<p lang={story.language} className="mt-5 text-lg leading-relaxed whitespace-pre-line">
							{story.body}
						</p>
						{translation && (
							<p lang="en" className={s.translation}>
								<span className="sr-only">English translation: </span>
								{translation}
							</p>
						)}
						{signOff}
						{extras}
					</div>
				</article>
			) : (
				<article className="mt-4 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
					<div className={cn(s.card, s.paper, story.kind === "oneliner" ? s.karatula : s.resibo, "max-w-xl")}>
						{story.kind === "oneliner" && <span className={s.tape} aria-hidden />}
						<span className={cn(story.kind === "note" ? s.receiptMeta : "mb-4 flex justify-between text-site-muted", s.mono)}>
							<span>{KIND_LABEL[story.kind]}</span>
							<span>{date}</span>
						</span>
						<h1 className={cn("font-display leading-tight font-extrabold tracking-tight text-balance", story.kind === "oneliner" ? "mb-4 text-xl" : "mb-3 text-[clamp(1.75rem,4vw,2.25rem)]")}>{story.title}</h1>
						{story.kind === "oneliner" ? (
							<q lang={story.language} className={s.signText}>
								{story.body}
							</q>
						) : (
							<p lang={story.language} className="mb-4 text-lg leading-relaxed whitespace-pre-line">
								{story.body}
							</p>
						)}
						{translation && (
							<p lang="en" className={s.translation}>
								<span className="sr-only">English translation: </span>
								{translation}
							</p>
						)}
						{signOff}
						{story.kind === "note" && <span className={cn(s.receiptFoot, s.mono, "mt-6 block")}>Salamat sa kwento • Merkado PH</span>}
					</div>
					<div>
						{attribution}
						{extras}
					</div>
				</article>
			)}

			{related.length > 0 && (
				<section aria-labelledby="more-kwento" className="mt-20">
					<h2 id="more-kwento" className="mb-8 font-display text-2xl font-bold tracking-tight">
						More kwento
					</h2>
					<KwentoWall stories={related} label="More stories" />
				</section>
			)}
		</>
	);
}
