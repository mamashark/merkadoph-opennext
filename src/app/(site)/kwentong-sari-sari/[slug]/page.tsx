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
	const story = await getPublicKwentoBySlug((await params).slug).catch(() => null);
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
	const story = await getPublicKwentoBySlug((await params).slug);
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
