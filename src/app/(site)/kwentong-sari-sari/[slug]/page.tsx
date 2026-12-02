import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicKwentoBySlug, getRelatedKwento, kwentoPath, KIND_LABEL, type KwentoCard } from "@/lib/kwento";
import { absoluteUrl, breadcrumbs, pageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/site/json-ld";
import { StoryView } from "@/components/kwento/story-view";
import s from "@/components/kwento/kwento.module.css";

// Cached as an ISR page (like bulletin/[slug]): refreshed once a day, and at once when a story is saved or withdrawn.
export const revalidate = 86400;

export function generateStaticParams() {
	return [];
}

/** The share text: the start of the story, never the credit (Dana m3). */
function shareDescription(title: string, body: string, kind: keyof typeof KIND_LABEL) {
	const text = body.replace(/\s+/g, " ").trim();
	const cut = text.length > 150 ? `${text.slice(0, text.lastIndexOf(" ", 149)).trimEnd()}…` : text;
	return cut || `${KIND_LABEL[kind]}: ${title}. From Kwentong Sari-Sari, stories from the Merkado PH shop at Torslanda torg.`;
}

export async function generateMetadata({ params }: PageProps<"/kwentong-sari-sari/[slug]">): Promise<Metadata> {
	let story: Awaited<ReturnType<typeof getPublicKwentoBySlug>>;
	try {
		story = await getPublicKwentoBySlug((await params).slug);
	} catch {
		// A database error is not a missing story (Quinn Q1): the page itself throws and error.tsx shows it.
		return { title: "Story unavailable", robots: { index: false } };
	}
	if (!story) return { title: "Story not found", robots: { index: false } };
	const cover = story.kind === "photo" ? (story.photos[0] ?? story.cover) : null;
	return pageMetadata({
		title: story.title,
		description: shareDescription(story.title, story.body, story.kind),
		path: kwentoPath(story.slug),
		// Photo stories share their cover; text stories the site's default card until Isa's Kwentong Sari-Sari card is in /public.
		image: cover ? { url: cover.url, alt: cover.alt } : null,
		type: "article",
		publishedTime: story.published_at,
		modifiedTime: story.updated_at,
		tags: story.tags.filter((t) => t.toLowerCase() !== "sample"),
	});
}

export default async function KwentoStoryPage({ params }: PageProps<"/kwentong-sari-sari/[slug]">) {
	const { slug } = await params;
	let story: Awaited<ReturnType<typeof getPublicKwentoBySlug>>;
	try {
		story = await getPublicKwentoBySlug(slug);
	} catch (err) {
		// Logged here (Workers Logs), then rethrown so the response is a 500 that ISR doesn't cache, shown by error.tsx
		// as "couldn't load", never as "not found" (Quinn Q1). Only a slug with no published story is a 404.
		console.error(`[kwento] story page ${JSON.stringify(slug.slice(0, 120))} failed to load:`, err instanceof Error ? err.message : err);
		throw new Error("Story failed to load");
	}
	if (!story) notFound();
	const path = kwentoPath(story.slug);
	const related = await getRelatedKwento(story.slug, story.tags, story.kind).catch(() => [] as KwentoCard[]);

	return (
		<main className={`${s.accent} mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14`}>
			{/* Breadcrumbs only: no author or credit in structured data (Dana m3). */}
			<JsonLd
				data={breadcrumbs([
					{ name: "Kwentong Sari-Sari", path: "/kwentong-sari-sari" },
					{ name: story.title, path },
				])}
			/>
			<StoryView story={story} shareUrl={absoluteUrl(path)} related={related} />
		</main>
	);
}
