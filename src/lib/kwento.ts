import "server-only";
import { cache } from "react";
import { z } from "zod";
import { cached, cachedPaged } from "@/lib/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { adminGet, adminList, isMediaUrl, toMediaUrl } from "@/lib/content-server";
import { PastEndError, pastEnd, searchTerm, tagsByUse } from "@/lib/content";
import { MEDIA_URL } from "@/lib/env";
import { OUR_STORY } from "@/lib/our-story-content";
import {
	BODY_MAX_CHARS,
	BODY_MAX_WORDS,
	DATE_PRECISIONS,
	KWENTO_PER_PAGE,
	MAX_PHOTOS,
	NOTES_MAX_CHARS,
	PHOTO_PEOPLE,
	TRANSLATION_MAX_CHARS,
	TYPE_FILTERS,
	wordCount,
	type DatePrecision,
	type KwentoKind,
	type KwentoPhoto,
	type KwentoStatus,
	type PhotoPeople,
	type TypeFilter,
} from "@/lib/kwento-shared";

export * from "@/lib/kwento-shared";

/**
 * Kwentong Sari-Sari data layer (spec v3, local/kwentong-sari-sari-spec.md). One table, public.kwento_entries, used by
 * the wall, the story page, the homepage band, /our-story, /search, the sitemap and the admin.
 *
 * Public reads use the anon key with column-level grants: every query lists its columns (the consent columns,
 * source_notes, author_id and archived_at are not granted, so select("*") is refused). RLS hides drafts and withdrawn
 * stories; liveOnly() repeats that so the intent is visible in the query.
 *
 * OUTLINE (Bea, 2026-12-01): written before the migration is applied, so nothing here has run against a database.
 */

/* ------------------------------ Types ------------------------------ */

export type KwentoEntry = {
	id: string;
	slug: string;
	title: string;
	body: string;
	language: string;
	translation: string | null;
	kind: KwentoKind;
	photos: KwentoPhoto[];
	story_date: string | null;
	date_precision: DatePrecision;
	credit_name: string | null;
	sign_off: string | null;
	hotspot_id: string | null;
	tags: string[];
	sort_order: number;
	featured_home: boolean;
	status: KwentoStatus;
	published_at: string | null;
	archived_at: string | null;
	// Private (admin only; never granted to the public key)
	consent_named: boolean;
	photo_people: PhotoPeople | null;
	consent_notes: string | null;
	source_notes: string | null;
	author_id: string | null;
	created_at: string;
	updated_at: string;
};

/** What a wall card shows. */
export type KwentoCard = Pick<
	KwentoEntry,
	"id" | "slug" | "title" | "body" | "language" | "translation" | "kind" | "photos" | "story_date" | "date_precision" | "credit_name" | "sign_off" | "tags" | "published_at"
>;
/** The story page: the card plus what the page needs for metadata and the /our-story link. */
export type KwentoPage = KwentoCard & Pick<KwentoEntry, "hotspot_id" | "updated_at">;

/** Public columns only (all granted in the migration). */
// TODO(Finn): the wall only needs the cover + a count. If page payloads get heavy, select `cover:photos->0` and add a
// stored photo_count (Arvid to decide); for now the full set is ≤ 20 small objects per card.
const CARD = "id,slug,title,body,language,translation,kind,photos,story_date,date_precision,credit_name,sign_off,tags,published_at";
const PAGE = `${CARD},hotspot_id,updated_at`;

/** /our-story hotspot ids: the list lives only in our-story-content.ts (spec §5.3). */
export const HOTSPOT_IDS = OUR_STORY.hotspots.map((h) => h.id);
export type HotspotId = (typeof OUR_STORY.hotspots)[number]["id"];
const isHotspotId = (v: string): v is HotspotId => (HOTSPOT_IDS as readonly string[]).includes(v);

type Filterable = { eq(c: string, v: unknown): Filterable; lte(c: string, v: unknown): Filterable };
/** Live = published and publish time reached (mirrors the RLS policy). */
function liveOnly<Q>(query: Q): Q {
	return (query as unknown as Filterable).eq("status", "published").lte("published_at", new Date().toISOString()) as unknown as Q;
}

// Minimal view of the builder, kept out of the generic constraint (Supabase's types recurse too deeply otherwise).
type Orderable = { order(c: string, o?: { ascending?: boolean; nullsFirst?: boolean }): Orderable };
/** Editorial order (spec §3): weight, then story date, then newest published, then id (stable paging). */
function editorialOrder<Q>(query: Q): Q {
	return (query as unknown as Orderable)
		.order("sort_order", { ascending: false })
		.order("story_date", { ascending: false, nullsFirst: false })
		.order("published_at", { ascending: false })
		.order("id", { ascending: true }) as unknown as Q;
}

/* ------------------------------ Admin save (Zod) ------------------------------ */

/** A text field: trimmed, cut to `max`, "" → null. */
const optionalText = (max: number) =>
	z
		.string()
		.optional()
		.transform((v) => v?.trim().slice(0, max) || null);

/**
 * One photo item. Both URLs must be in our media library AND under this entry's own prefix, so a story can never point
 * at another story's (or the blog's) files, and withdrawal can delete everything by prefix (spec §6.4).
 */
function photoSchema(entryId: string) {
	const prefix = `${MEDIA_URL}/kwento/${entryId}/`;
	const ownMedia = z
		.string()
		.trim()
		.refine(isMediaUrl, "Not a media library URL.")
		.transform((v) => toMediaUrl(new URL(v)))
		.refine((v) => v.startsWith(prefix) && v.endsWith(".webp"), "Photo is not part of this story.");
	const dim = z.coerce.number().int().min(1).max(4000);
	return z.object({
		url: ownMedia,
		thumb_url: ownMedia,
		alt: z.string().trim().max(200).default(""),
		caption: z.string().trim().max(300).default(""),
		credit: z.string().trim().max(120).default(""),
		width: dim,
		height: dim,
	}) satisfies z.ZodType<KwentoPhoto, unknown>;
}

/**
 * The editor's fields. `kind` is NOT here (Arvid M2): the action sets it with kwentoKind({ body, photos }). `status`
 * comes from the button pressed (save draft / publish); withdraw and delete are separate actions. Drafts may be
 * incomplete; the publish rules (spec §6.2.5) run only when status = "published" and mirror the DB checks.
 * Needs the entry id, so photos are saved after the first draft save (spec §6.3).
 */
export function kwentoSaveSchema(entryId: string) {
	return z
		.object({
			title: z.string().trim().min(1, "Add a title.").max(200),
			slug: z.string().trim().max(80).optional(), // TODO(Finn): auto from the title via uniqueSlug(); locked after first publish
			body: z
				.string()
				.trim()
				.max(BODY_MAX_CHARS, `Keep it under ${BODY_MAX_CHARS} characters.`)
				.refine((v) => wordCount(v) <= BODY_MAX_WORDS, `Keep it to ${BODY_MAX_WORDS} words; a longer story belongs on the blog.`),
			language: z
				.string()
				.trim()
				.regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
				.default("en"),
			translation: optionalText(TRANSLATION_MAX_CHARS),
			photos: z.array(photoSchema(entryId)).max(MAX_PHOTOS, `At most ${MAX_PHOTOS} photos.`).default([]),
			story_date: z.union([z.literal(""), z.iso.date()]).optional(),
			date_precision: z.enum(DATE_PRECISIONS).default("none"),
			credit_name: optionalText(120),
			sign_off: optionalText(120),
			hotspot_id: z
				.string()
				.optional()
				.transform((v) => (v && isHotspotId(v) ? v : null)),
			tags: z.array(z.string()).max(20).default([]), // TODO(Finn): parse with readTags() like the other forms
			sort_order: z.coerce.number().int().min(-1000).max(1000).default(0),
			featured_home: z.boolean().default(false),
			status: z.enum(["draft", "published"]),
			// Private
			consent_named: z.boolean().default(false),
			photo_people: z.enum(PHOTO_PEOPLE).nullable().default(null),
			consent_notes: optionalText(NOTES_MAX_CHARS),
			source_notes: optionalText(NOTES_MAX_CHARS),
		})
		.transform(({ story_date, date_precision, ...rest }) => {
			// Month precision is stored as the 1st, year as Jan 1; no date = precision "none" (DB checks the same).
			const d = story_date || null;
			const precision: DatePrecision = d ? (date_precision === "none" ? "day" : date_precision) : "none";
			const normalised = !d ? null : precision === "year" ? `${d.slice(0, 4)}-01-01` : precision === "month" ? `${d.slice(0, 7)}-01` : d;
			const translation = rest.language === "en" ? null : rest.translation;
			const consent_named = rest.credit_name ? rest.consent_named : false;
			const photo_people = rest.photos.length ? rest.photo_people : null;
			return { ...rest, translation, consent_named, photo_people, story_date: normalised, date_precision: precision };
		})
		.superRefine((v, ctx) => {
			if (v.status !== "published") return;
			if (!v.body) ctx.addIssue({ code: "custom", path: ["body"], message: "Add the story before publishing." });
			v.photos.forEach((p, i) => {
				if (!p.alt) ctx.addIssue({ code: "custom", path: ["photos", i, "alt"], message: `Photo ${i + 1} needs alt text.` });
			});
			if (v.photos.length && !v.photo_people) ctx.addIssue({ code: "custom", path: ["photo_people"], message: "Choose who is in the photos." });
			if (v.credit_name && !v.consent_named) ctx.addIssue({ code: "custom", path: ["consent_named"], message: "A named credit needs their OK, or leave it empty for “a suki”." });
		});
}
export type KwentoSaveInput = z.output<ReturnType<typeof kwentoSaveSchema>>;

/* ------------------------------ Public ------------------------------ */

/** Tags used by published stories, most used first: the only values ?tag= accepts on the wall. */
export const getKwentoTags = cached(async (): Promise<string[]> => {
	const { data, error } = await liveOnly(createPublicClient().from("kwento_entries").select("tags")).limit(5000);
	if (error) throw new Error(`Failed to load story tags: ${error.message}`);
	return tagsByUse((data ?? []) as { tags: string[] }[]);
}, "kwento:tags", ["kwento"]);

/**
 * One page of the wall. `type` and `tag` must already be validated by the page (isTypeFilter, getKwentoTags);
 * "" = all. Past the end throws PastEndError (not cached); the page answers notFound().
 */
async function queryWall(type: TypeFilter | "", tag: string, page: number = 1, perPage: number = KWENTO_PER_PAGE) {
	const from = (page - 1) * perPage;
	let query = liveOnly(createPublicClient().from("kwento_entries").select(CARD, { count: "exact" }));
	if (type) query = query.eq("kind", TYPE_FILTERS[type]);
	if (tag) query = query.contains("tags", [tag]);
	const { data, count, error } = await editorialOrder(query).range(from, from + perPage - 1);
	if (error) {
		if (pastEnd(error)) throw new PastEndError();
		throw new Error(`Failed to load stories: ${error.message}`);
	}
	return { items: (data ?? []) as unknown as KwentoCard[], total: count ?? 0 };
}
const EMPTY_WALL = { items: [] as KwentoCard[], total: 0 };
export const getPublicKwento = cachedPaged(queryWall, "kwento:wall", ["kwento"], EMPTY_WALL);

export const getPublicKwentoBySlug = cache(
	cached(async (slug: string): Promise<KwentoPage | null> => {
		const { data, error } = await liveOnly(createPublicClient().from("kwento_entries").select(PAGE).eq("slug", slug)).maybeSingle();
		if (error) throw new Error(`Failed to load story: ${error.message}`);
		return data as unknown as KwentoPage | null;
	}, "kwento:bySlug", ["kwento"]),
);

/** Up to `limit` other stories: shared tags first, then the same kind (spec §3). */
export const getRelatedKwento = cached(async (slug: string, tags: string[], kind: KwentoKind, limit: number = 3): Promise<KwentoCard[]> => {
	const db = createPublicClient();
	const picked: KwentoCard[] = [];
	if (tags.length) {
		const { data, error } = await editorialOrder(liveOnly(db.from("kwento_entries").select(CARD)).neq("slug", slug).overlaps("tags", tags)).limit(limit);
		if (error) throw new Error(`Failed to load related stories: ${error.message}`);
		picked.push(...((data ?? []) as unknown as KwentoCard[]));
	}
	if (picked.length < limit) {
		const { data, error } = await editorialOrder(liveOnly(db.from("kwento_entries").select(CARD)).neq("slug", slug).eq("kind", kind)).limit(limit + picked.length);
		if (error) throw new Error(`Failed to load related stories: ${error.message}`);
		const seen = new Set(picked.map((p) => p.id));
		picked.push(...((data ?? []) as unknown as KwentoCard[]).filter((r) => !seen.has(r.id)));
	}
	return picked.slice(0, limit);
}, "kwento:related", ["kwento"]);

/**
 * The homepage band (spec §3): one text story (karatula or resibo) and one photo story. For each group the homepage
 * pick (featured_home) comes first, otherwise the first story in editorial order. Either can be null (empty state).
 */
export const getHomeKwento = cached(async (): Promise<{ text: KwentoCard | null; photo: KwentoCard | null }> => {
	const db = createPublicClient();
	async function first(kinds: KwentoKind[]): Promise<KwentoCard | null> {
		for (const featured of [true, false]) {
			let q = liveOnly(db.from("kwento_entries").select(CARD)).in("kind", kinds);
			if (featured) q = q.eq("featured_home", true);
			const { data, error } = await editorialOrder(q).limit(1);
			if (error) throw new Error(`Failed to load homepage stories: ${error.message}`);
			if (data?.length) return data[0] as unknown as KwentoCard;
		}
		return null;
	}
	const [text, photo] = await Promise.all([first(["oneliner", "note"]), first(["photo"])]);
	return { text, photo };
}, "kwento:home", ["kwento"]);

/**
 * /our-story links (spec §5.3): hotspot id → slug of the first linked published story in editorial order. Unknown ids
 * are ignored. OurStoryPage awaits this in a try/catch and falls back to {} so the page never fails because of Kwento.
 */
export const getKwentoHotspotLinks = cached(async (): Promise<Partial<Record<HotspotId, string>>> => {
	const { data, error } = await editorialOrder(liveOnly(createPublicClient().from("kwento_entries").select("hotspot_id,slug")).not("hotspot_id", "is", null)).limit(500);
	if (error) throw new Error(`Failed to load story links: ${error.message}`);
	const links: Partial<Record<HotspotId, string>> = {};
	for (const { hotspot_id, slug } of (data ?? []) as { hotspot_id: string; slug: string }[]) {
		if (isHotspotId(hotspot_id) && !links[hotspot_id]) links[hotspot_id] = slug;
	}
	return links;
}, "kwento-hotspots", ["kwento"]);

/** Site search (/search): published stories whose title, body or translation contains `term` (already searchTerm()-cleaned). */
export async function searchPublicKwento(term: string, limit: number = 8) {
	const t = searchTerm(term);
	if (!t) return [];
	const { data, error } = await liveOnly(createPublicClient().from("kwento_entries").select("slug,title,kind,body,published_at"))
		.or(`title.ilike.%${t}%,body.ilike.%${t}%,translation.ilike.%${t}%`)
		.order("published_at", { ascending: false })
		.limit(limit);
	if (error) throw new Error(`Failed to search stories: ${error.message}`);
	return (data ?? []) as { slug: string; title: string; kind: KwentoKind; body: string; published_at: string | null }[];
}

/** Every published story page, for the sitemap. */
export const getKwentoSlugs = cached(async () => {
	const { data } = await liveOnly(createPublicClient().from("kwento_entries").select("slug,updated_at")).limit(5000);
	return (data ?? []) as { slug: string; updated_at: string }[];
}, "kwento:slugs", ["kwento"]);

/* ------------------------------ Admin ------------------------------ */

export const KWENTO_SORTS = {
	updated: { column: "updated_at", ascending: false },
	published: { column: "published_at", ascending: false },
	title: { column: "title", ascending: true },
	weight: { column: "sort_order", ascending: false },
} as const;

export type KwentoAdminRow = Pick<KwentoEntry, "id" | "title" | "slug" | "kind" | "status" | "published_at" | "featured_home" | "hotspot_id" | "tags" | "updated_at">;
const ADMIN_ROW = "id,title,slug,kind,status,published_at,featured_home,hotspot_id,tags,updated_at";

/** Admin list (spec §6.1): q, kind, status, tag, sort whitelist; .range() + count via adminList(). */
export function adminListKwento(opts: { q?: string; kind?: string; status?: string; tag?: string; sort?: string; page?: number; perPage?: number }) {
	return adminList<KwentoAdminRow>("kwento_entries", {
		columns: ADMIN_ROW,
		q: opts.q,
		searchColumns: ["title", "body", "translation"],
		state: "", // draft / published / archived are filtered below
		page: opts.page,
		perPage: opts.perPage,
		order: KWENTO_SORTS[opts.sort as keyof typeof KWENTO_SORTS] ?? KWENTO_SORTS.updated,
		refine: (query) => {
			let q = query;
			if (opts.kind && (["oneliner", "note", "photo"] as string[]).includes(opts.kind)) q = q.eq("kind", opts.kind);
			if (opts.status && (["draft", "published", "archived"] as string[]).includes(opts.status)) q = q.eq("status", opts.status);
			if (opts.tag) q = q.contains("tags", [opts.tag]);
			return q;
		},
	});
}

/** The whole row, private columns included (service role, after requireAdmin()). */
export const adminGetKwento = (id: string) => adminGet<KwentoEntry>("kwento_entries", id);

// TODO(Finn + Bea, build step): save / publish / unpublish / withdraw / delete actions in src/app/admin/kwento/actions.ts
// (upsertRow + onSlugChange, kind = kwentoKind(), purgeContent("kwento"), audit; withdraw order per spec §6.2.7),
// media.ts changes (cacheControl, deletePrefix, "kwento" bucket), the 24-month clearing in maintenance.ts, the
// kwento count in tags.ts / Tags admin, and a scheduled-refresh CHECKS entry if scheduled publishing is offered.
