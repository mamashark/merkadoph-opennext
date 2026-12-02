import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getKwentoTags, getPublicKwento, KWENTO_PER_PAGE, TYPE_FILTER_LABEL, isTypeFilter, type KwentoCard, type TypeFilter } from "@/lib/kwento";
import { pageParam, param } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";
import { ChipFilter, EmptyNotice, LinkTabs, PageIntro } from "@/components/site/content-card";
import { Pagination } from "@/components/admin/pagination";
import { KwentoWall } from "@/components/kwento/kwento-card";
import s from "@/components/kwento/kwento.module.css";

// Renders per request (it reads the filters from the URL); the data comes from the cache (spec v3 §3).

const TITLE = "Kwentong Sari-Sari";
const EYEBROW = "Torslanda torg • Community archive";
const DESCRIPTION = "Small moments, happy mix-ups and counter conversations from our days at Merkado PH, our Filipino shop at Torslanda torg in Gothenburg.";
const BASE = "/kwentong-sari-sari";

type Filters = { type: TypeFilter | ""; tag: string; page: number };

/** Only known values are used (guidelines §0.5): an unknown ?type= or ?tag= is ignored, never an error. */
async function readFilters(searchParams: PageProps<"/kwentong-sari-sari">["searchParams"]): Promise<Filters & { tags: string[] }> {
	const params = await searchParams;
	const tags = (
		await getKwentoTags().catch((e) => {
			console.error("[kwento] wall tags", e instanceof Error ? e.message : e);
			return [] as string[];
		})
	).filter((t) => t.toLowerCase() !== "sample");
	const rawType = param(params, "type");
	const rawTag = param(params, "tag");
	return { type: isTypeFilter(rawType) ? rawType : "", tag: tags.includes(rawTag) ? rawTag : "", page: pageParam(params), tags };
}

const listHref = ({ type, tag, page }: Partial<Filters>) => {
	const qs = new URLSearchParams({ ...(type ? { type } : {}), ...(tag ? { tag } : {}), ...(page && page > 1 ? { page: String(page) } : {}) }).toString();
	return qs ? `${BASE}?${qs}` : BASE;
};

export async function generateMetadata({ searchParams }: PageProps<"/kwentong-sari-sari">): Promise<Metadata> {
	const { type, tag, page } = await readFilters(searchParams);
	const label = [type ? TYPE_FILTER_LABEL[type] : null, tag || null].filter(Boolean).join(", ");
	return pageMetadata({ title: `${TITLE}${label ? `: ${label}` : ""}${page > 1 ? ` — Page ${page}` : ""}`, description: DESCRIPTION, path: listHref({ type, tag, page }) });
}

export default async function KwentoWallPage({ searchParams }: PageProps<"/kwentong-sari-sari">) {
	const { type, tag, page, tags } = await readFilters(searchParams);
	// A database error is logged and shown as such (Arvid m11, Strict rule 6): never as "No stories here yet" or a 404.
	const { items, total, failed } = await getPublicKwento(type, tag, page)
		.then((r) => ({ ...r, failed: false }))
		.catch((e) => {
			console.error("[kwento] wall", e instanceof Error ? e.message : e);
			return { items: [] as KwentoCard[], total: 0, failed: true };
		});
	// Past the last page: a 404, not an empty page (spec §3; PastEndError is answered with an empty page).
	if (!failed && page > 1 && items.length === 0) notFound();
	const filtered = !!(type || tag);

	return (
		<main className={`${s.accent} mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16`}>
			<PageIntro eyebrow={EYEBROW} title={TITLE} description={DESCRIPTION} />

			<LinkTabs
				label="Kind of story"
				current={type}
				tabs={[
					{ label: "All stories", value: "", href: listHref({ tag }) },
					...(Object.keys(TYPE_FILTER_LABEL) as TypeFilter[]).map((t) => ({ label: TYPE_FILTER_LABEL[t], value: t, href: listHref({ type: t, tag }) })),
				]}
			/>
			{tags.length > 0 && <ChipFilter label="Filter by tag" allLabel="All tags" items={tags} current={tag} href={(v) => listHref({ type, tag: v })} visible={8} />}

			{/* Announced when the filters change. */}
			<p className="mb-8 text-sm text-site-muted empty:hidden" aria-live="polite">
				{filtered ? `${total} ${total === 1 ? "story" : "stories"}` : ""}
			</p>

			{failed ? (
				<EmptyNotice title="Stories couldn't load right now" description="Please try again in a moment." />
			) : items.length === 0 ? (
				<>
					<EmptyNotice
						title="No stories here yet"
						description={filtered ? "Nothing matches this filter. Try another one, or see every story." : "Stories from the counter at Torslanda torg will appear here."}
					/>
					{filtered && (
						<p className="mt-6 text-center">
							<Link href={BASE} className="inline-flex min-h-11 items-center border border-site-ink bg-site-ink px-5 font-label text-xs font-medium tracking-[0.1em] text-site-bg uppercase hover:bg-transparent hover:text-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
								Show all stories
							</Link>
						</p>
					)}
				</>
			) : (
				<div className="pt-4">
					<h2 className="sr-only">{type ? TYPE_FILTER_LABEL[type] : "All stories"}</h2>
					<KwentoWall stories={items} label="Stories" priorityFirst={1} />
				</div>
			)}

			{total > KWENTO_PER_PAGE && (
				<div className="mt-14">
					<Pagination tone="site" page={page} perPage={KWENTO_PER_PAGE} total={total} basePath={BASE} params={{ ...(type ? { type } : {}), ...(tag ? { tag } : {}) }} />
				</div>
			)}
		</main>
	);
}
