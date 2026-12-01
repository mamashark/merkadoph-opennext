import "server-only";
import { z } from "zod";
import { CAPTION_MAX } from "@/lib/blog-layout";
import { MEDIA_URL, SUPABASE_URL, toSitePath } from "@/lib/env";
import { revalidatePath } from "next/cache";
import { purgeContent, type ContentTag } from "@/lib/cache";
import { audit } from "@/lib/audit";
import { onSlugChange } from "@/lib/redirects";
import { createAdminClient } from "@/lib/supabase/admin";
import { fromDateTimeInput } from "@/lib/datetime";
import { isHttpUrl, pastEnd, slugify, type ContentStatus, type ContentTable, type GalleryImage } from "@/lib/content";

// Server-side helpers shared by the content Server Actions. Callers must have passed requireAdmin().

export function text(formData: FormData, key: string, max: number): string {
	return String(formData.get(key) ?? "")
		.trim()
		.slice(0, max);
}

export function optional(value: string): string | null {
	return value || null;
}

/**
 * Button/CTA links: an http(s) URL or a path on this site ("/#contact"). Links to our own site are
 * stored as paths, so content never carries a domain (reference.md: NEXT_PUBLIC_SITE_URL only).
 */
export function optionalLink(formData: FormData, key: string): string | null {
	const value = toSitePath(text(formData, key, 1000));
	if (!value) return null;
	// No whitespace or backslashes: "/\\evil.example" would resolve to another site (Sig, 2026-11-25).
	if (value.startsWith("/") && !value.startsWith("//") && !/[\s\\]/.test(value)) return value;
	return isHttpUrl(value) ? value : null;
}

export function optionalUrl(formData: FormData, key: string): string | null {
	const value = text(formData, key, 1000);
	// Never a kwento story's photo (Sig M4): covers, sources and links elsewhere can't point into kwento/.
	return value && isHttpUrl(value) && !isKwentoMediaUrl(value) ? value : null;
}

/**
 * Our media library. Since 2026-11-27 it lives in Cloudflare R2 at MEDIA_URL (`<MEDIA_URL>/<bucket>/<path>`); before
 * that it was Supabase Storage (`<SUPABASE_URL>/storage/v1/object/public/<bucket>/<path>`). Old URLs are still
 * accepted (an admin form opened before the move) and stored in the new form, see `toMediaUrl`.
 */
const MEDIA_ORIGIN = new URL(MEDIA_URL).origin;
const LEGACY_ORIGIN = new URL(SUPABASE_URL).origin;
const LEGACY_PATH = "/storage/v1/object/public/";

/** The R2 form of a media URL: legacy Supabase public URLs are moved to MEDIA_URL with the same `<bucket>/<path>`. */
export function toMediaUrl(u: URL): string {
	if (u.origin === LEGACY_ORIGIN && u.pathname.startsWith(LEGACY_PATH)) return `${MEDIA_ORIGIN}/${u.pathname.slice(LEGACY_PATH.length)}${u.search}`;
	return `${u.origin}${u.pathname}${u.search}`;
}

/**
 * True for a public file in our media library. Parsed, not prefix-matched (Sig F4): our origin, a path below the
 * root, and no path tricks (`..`, encoded dots/slashes, backslashes, whitespace) that could point elsewhere.
 */
export function isMediaUrl(value: string): boolean {
	if (!value || value.length > 1000 || /[\s\\]|\.\.|%2e|%2f|%5c/i.test(value)) return false;
	try {
		const u = new URL(value);
		if (u.username || u.password) return false;
		if (u.origin === MEDIA_ORIGIN) return u.pathname.length > 1;
		return u.origin === LEGACY_ORIGIN && u.pathname.startsWith(LEGACY_PATH) && u.pathname.length > LEGACY_PATH.length;
	} catch {
		return false;
	}
}

/**
 * Kwentong Sari-Sari photos (`<MEDIA_URL>/kwento/…`) belong to one story and are deleted when it is withdrawn, with
 * a one-day cache instead of a year (Sig M4). Other content must never point at them: a withdrawn story would break
 * the post, and the photo couldn't reliably leave the caches.
 */
export function isKwentoMediaUrl(value: string): boolean {
	try {
		const u = new URL(value);
		return u.origin === MEDIA_ORIGIN && /^\/kwento(\/|$)/i.test(decodeURIComponent(u.pathname));
	} catch {
		return false;
	}
}

/** A media library URL other content may use: our media library, but not a kwento story's photos (Sig M4). */
export const isSharedMediaUrl = (value: string) => isMediaUrl(value) && !isKwentoMediaUrl(value);

/** A text field cut to `max` characters (never rejected, so a long caption doesn't lose the whole photo). */
const clipped = (max: number) => z.unknown().transform((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""));
/** A media library URL, stored in its normalised form (Sig R3). */
const mediaUrlSchema = z.string().trim().refine(isSharedMediaUrl).transform((v) => toMediaUrl(new URL(v)));
/** Zod schemas for media inputs (Strict rule 5; Sig F5). Portfolio descriptions keep 500; blog captions use CAPTION_MAX. */
export const galleryItemSchema = z.object({ url: mediaUrlSchema, alt: clipped(200), description: clipped(500) });
export const blogPhotoSchema = z.object({ url: mediaUrlSchema, alt: clipped(200), caption: clipped(CAPTION_MAX) });

/** A URL from our media library, or null (anything else is dropped, never stored). */
export function mediaUrl(formData: FormData, key: string): string | null {
	const value = text(formData, key, 1000);
	return isSharedMediaUrl(value) ? toMediaUrl(new URL(value)) : null;
}

/** A gallery field (GalleryField's JSON): media library images only, trimmed, at most `max`. Bad input → []. */
export function readGallery(raw: FormDataEntryValue | null, max: number): GalleryImage[] {
	let parsed: unknown;
	try {
		parsed = JSON.parse(String(raw ?? "[]"));
	} catch {
		return [];
	}
	if (!Array.isArray(parsed)) return [];
	// Each item on its own: a bad one is dropped, the rest are kept.
	return parsed
		.map((g) => galleryItemSchema.safeParse(g))
		.filter((r) => r.success)
		.map((r) => r.data)
		.slice(0, max);
}

export function readTags(raw: FormDataEntryValue | null): string[] {
	const tags = new Map<string, string>();
	for (const tag of String(raw ?? "").split(",")) {
		const t = tag.trim().replace(/\s+/g, " ").slice(0, 40);
		if (t && !tags.has(t.toLowerCase())) tags.set(t.toLowerCase(), t);
	}
	return Array.from(tags.values()).slice(0, 10);
}

/** Appends -2, -3… until the slug is free in `table` (ignoring the row being edited). */
export async function uniqueSlug(table: ContentTable, raw: string, excludeId?: string): Promise<string> {
	const base = slugify(raw) || "item";
	const { data } = await createAdminClient().from(table).select("id,slug").like("slug", `${base}%`);
	const taken = new Set((data ?? []).filter((r) => r.id !== excludeId).map((r) => r.slug as string));
	if (!taken.has(base)) return base;
	for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

export type Intent = "draft" | "publish" | "save" | "unpublish";

/**
 * Works out status + publish date from the pressed button and the "Publish date" field.
 * A publish date in the future keeps the row hidden until then (scheduled).
 */
export function resolvePublishing(formData: FormData, existing: { status: ContentStatus; published_at: string | null } | null) {
	const intent = String(formData.get("intent") ?? "draft") as Intent;
	const chosen = fromDateTimeInput(formData.get("published_at"));

	const status: ContentStatus = intent === "publish" ? "published" : intent === "unpublish" ? "draft" : (existing?.status ?? "draft");
	const published_at = chosen ?? (status === "published" ? (existing?.published_at ?? new Date().toISOString()) : (existing?.published_at ?? null));

	const notice = intent === "publish" ? "published" : intent === "unpublish" ? "unpublished" : existing ? "saved" : "created";
	return { status, published_at, notice };
}

/** Fields every content type shares. */
export function commonFields(formData: FormData) {
	return {
		title: text(formData, "title", 200),
		excerpt: optional(text(formData, "excerpt", 500)),
		content: String(formData.get("content") ?? "").slice(0, 200_000),
		cover_image_url: optionalUrl(formData, "cover_image_url"),
		cover_image_alt: optional(text(formData, "cover_image_alt", 200)),
		tags: readTags(formData.get("tags")),
		meta_title: optional(text(formData, "meta_title", 70)),
		meta_description: optional(text(formData, "meta_description", 170)),
	};
}

/** After a save/delete in a Server Action: purge that content type's cached data and pages, plus the admin views. */
export function revalidateContent(
	publicBase: `/${ContentTag}`,
	adminBase: string,
	slugs: Array<string | null | undefined> = [],
	/** Data tag to purge, when the public section name differs from it (/press is tagged "bulletin"). */
	tag: ContentTag = publicBase.slice(1) as ContentTag,
) {
	purgeContent(tag, slugs);
	revalidatePath(adminBase);
	revalidatePath("/admin");
}

// Minimal view of a PostgREST filter builder. Kept out of the generic constraint on purpose:
// constraining Q against Supabase's builder types makes TypeScript recurse too deeply.
type Filterable = { eq(column: string, value: unknown): Filterable; lte(column: string, value: unknown): Filterable; gt(column: string, value: unknown): Filterable };

/** Admin list filter by display state (draft / scheduled / published). Unknown values leave the query unchanged. */
export function filterByState<Q>(query: Q, state: string): Q {
	const q = query as unknown as Filterable;
	const now = new Date().toISOString();
	if (state === "draft") return q.eq("status", "draft") as unknown as Q;
	if (state === "published") return q.eq("status", "published").lte("published_at", now) as unknown as Q;
	if (state === "scheduled") return q.eq("status", "published").gt("published_at", now) as unknown as Q;
	return query;
}

/** Public visibility, mirroring the RLS policy (kept explicit so intent is clear in queries). */
export function onlyLive<Q>(query: Q): Q {
	return (query as unknown as Filterable).eq("status", "published").lte("published_at", new Date().toISOString()) as unknown as Q;
}

type ListOptions = {
	columns: string;
	q?: string;
	searchColumns: string[];
	state?: string;
	page?: number;
	perPage?: number;
	order: { column: string; ascending: boolean };
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped PostgREST builder
	refine?: (query: any) => any;
};

/** Paginated, searchable, filterable admin listing for any content table. */
export async function adminList<T>(table: ContentTable, { columns, q, searchColumns, state, page = 1, perPage = 20, order, refine }: ListOptions) {
	let query = filterByState(createAdminClient().from(table).select(columns, { count: "exact" }), state ?? "");
	const term = q ? q.replace(/[%_,()*\\]/g, " ").trim() : "";
	if (term) query = query.or(searchColumns.map((c) => `${c}.ilike.%${term}%`).join(","));
	if (refine) query = refine(query);

	const from = (page - 1) * perPage;
	const { data, count, error } = await query.order(order.column, { ascending: order.ascending, nullsFirst: false }).range(from, from + perPage - 1);
	if (error && !pastEnd(error)) throw new Error(`Failed to load ${table}: ${error.message}`);
	return { rows: (error ? [] : (data ?? [])) as T[], total: count ?? 0 };
}

export async function adminGet<T>(table: ContentTable, id: string): Promise<T | null> {
	const { data, error } = await createAdminClient().from(table).select("*").eq("id", id).maybeSingle();
	if (error) throw new Error(`Failed to load ${table}: ${error.message}`);
	return data as T | null;
}

export async function adminCount(table: ContentTable, live = false): Promise<number> {
	const base = createAdminClient().from(table).select("id", { count: "exact", head: true });
	const { count, error } = await (live ? onlyLive(base) : base);
	if (error) throw new Error(`Failed to count ${table}: ${error.message}`);
	return count ?? 0;
}

export async function fetchExisting(table: ContentTable, id: string | undefined) {
	if (!id) return null;
	const { data } = await createAdminClient().from(table).select("slug,status,published_at").eq("id", id).maybeSingle();
	if (!data) throw new Error("That item no longer exists.");
	return data as { slug: string; status: ContentStatus; published_at: string | null };
}

/** Insert or update, returning the row id. */
/** Insert or update, returning the row id. Also writes the audit log and slug-change redirects. */
export async function upsertRow(
	table: ContentTable,
	id: string | undefined,
	values: Record<string, unknown>,
	insertExtra: Record<string, unknown>,
	/** Public URL prefix of a row, for tables whose items live under more than one section (bulletin items: /bulletin or /press). */
	baseOf?: (row: Record<string, unknown>) => string,
) {
	const db = createAdminClient();
	if (id) {
		const { data: before } = await db.from(table).select("*").eq("id", id).maybeSingle();
		const { error } = await db.from(table).update(values).eq("id", id);
		if (error) throw new Error(`Couldn't save: ${error.message}`);
		// Published pages (and categories, which have no status) keep their old URL working.
		const wasLive = before && (!("status" in before) || before.status === "published");
		if (wasLive && typeof values.slug === "string") {
			const bases = baseOf ? { from: baseOf(before), to: baseOf({ ...before, ...values }) } : undefined;
			// A changed slug, or (for sectioned tables) a changed section, keeps the old URL working.
			if (before.slug !== values.slug || (bases && bases.from !== bases.to)) {
				await onSlugChange(table, before.slug as string, values.slug, bases).catch((e) => console.error("redirect create failed:", e));
			}
		}
		await audit({ kind: "admin", action: `${table}.update`, entity: table, entityId: id, summary: String(values.title ?? values.name ?? before?.title ?? before?.name ?? "") });
		return id;
	}
	const { data, error } = await db
		.from(table)
		.insert({ ...values, ...insertExtra })
		.select("id")
		.single();
	if (error) throw new Error(`Couldn't create: ${error.message}`);
	await audit({ kind: "admin", action: `${table}.create`, entity: table, entityId: data.id as string, summary: String(values.title ?? values.name ?? "") });
	return data.id as string;
}

export async function deleteRow(table: ContentTable, id: string): Promise<{ slug?: string; error?: string }> {
	const db = createAdminClient();
	const { data } = await db.from(table).select("*").eq("id", id).maybeSingle();
	const { error } = await db.from(table).delete().eq("id", id);
	if (!error) await audit({ kind: "admin", action: `${table}.delete`, entity: table, entityId: id, summary: String(data?.title ?? data?.name ?? "") });
	return { slug: data?.slug as string | undefined, error: error?.message };
}
