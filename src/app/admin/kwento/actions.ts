"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { purgeContent } from "@/lib/cache";
import { readTags, revalidateContent, uniqueSlug, upsertRow } from "@/lib/content-server";
import { adminGetKwento, kwentoKind, kwentoSaveSchema, toKwentoRow, type KwentoEntry, type KwentoPhoto } from "@/lib/kwento";
import { eraseKwentoEntry } from "@/lib/kwento-admin";
import { deleteKwentoUrls, deletePrefix, kwentoPrefix, tidyKwentoPrefix, uploadKwentoPhotos, type KwentoUpload } from "@/lib/media";
import { PHOTOS_PER_UPLOAD } from "@/lib/kwento-photos";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/validation";
import { KWENTO_ERRORS } from "./notices";

/*
 * Kwentong Sari-Sari admin actions (spec v3 §6.2–6.4). Every action calls requireAdmin() first (Strict rule 3). The
 * row is always loaded by its uuid on the server (Sig m1a / B5): the photo prefix, the previous consent and the slug
 * never come from the form. Errors go back as ?error=<codes> mapped to fixed text (KWENTO_ERRORS).
 */

type Intent = "draft" | "publish" | "save" | "unpublish" | "restore";
const INTENTS: Intent[] = ["draft", "publish", "save", "unpublish", "restore"];

const uuidOrNull = (v: FormDataEntryValue | null) => {
	const s = String(v ?? "").trim();
	return UUID.test(s) ? s.toLowerCase() : null;
};
const editPath = (id: string | null | undefined) => (id ? `/admin/kwento/${id}/edit` : "/admin/kwento/new");
const back = (id: string | null | undefined, params: Record<string, string>): never => redirect(`${editPath(id)}?${new URLSearchParams(params)}`);

/** Zod issues → known error codes (field names; photo alt text has its own). */
function errorCodes(error: z.ZodError): string {
	const codes = new Set<string>();
	for (const issue of error.issues) {
		const [field] = issue.path;
		const code = field === "photos" && issue.path.includes("alt") ? "alt" : String(field ?? "");
		codes.add(Object.hasOwn(KWENTO_ERRORS, code) ? code : "invalid");
	}
	return [...codes].slice(0, 6).join(",");
}

/** A failed DB check → the code for it (the constraint names come from the migration). */
function dbErrorCode(message: string): string {
	return /kwento_(named_has_consent|photo_credits_have_consent|photos_have_attestation|story_has_attestation)/.test(message) ? "db-consent" : "save";
}

function readPhotos(raw: FormDataEntryValue | null): unknown[] {
	try {
		const v = JSON.parse(String(raw ?? "[]"));
		return Array.isArray(v) ? v.slice(0, 40) : [];
	} catch {
		return [];
	}
}

/**
 * A withdrawn story's photos were deleted. A stale tab that saves it afterwards may still post them: only photos the
 * stored row still lists are kept, so dead URLs never come back on the restored draft (Arvid m6).
 */
function keptPhotos(raw: unknown[], previous: KwentoEntry | null): unknown[] {
	if (previous?.status !== "archived") return raw;
	const stored = new Set(previous.photos.map((p) => p.url));
	return raw.filter((p) => !!p && typeof p === "object" && stored.has(String((p as { url?: unknown }).url ?? "")));
}

/** The editor's fields as Zod input. `status` comes from the button pressed, never from a field. */
function formInput(formData: FormData, status: "draft" | "published", previous: KwentoEntry | null) {
	const str = (k: string) => String(formData.get(k) ?? "");
	const choice = (k: string) => str(k) || null;
	return {
		title: str("title"),
		slug: str("slug"),
		body: str("body"),
		language: str("language") || "en",
		translation: str("translation"),
		photos: keptPhotos(readPhotos(formData.get("photos")), previous),
		story_date: str("story_date"),
		date_precision: str("date_precision") || "none",
		credit_name: str("credit_name"),
		sign_off: str("sign_off"),
		hotspot_id: str("hotspot_id"),
		tags: readTags(formData.get("tags")),
		sort_order: str("sort_order") || "0",
		featured_home: formData.get("featured_home") === "on",
		status,
		consent_named: formData.get("consent_named") === "on",
		confirm_named: formData.get("confirm_named") === "on",
		photo_people: choice("photo_people"),
		confirm_photos: formData.get("confirm_photos") === "on",
		story_people: choice("story_people"),
		consent_notes: str("consent_notes"),
		source_notes: str("source_notes"),
	};
}

const photoUrls = (photos: Pick<KwentoPhoto, "url" | "thumb_url">[]) => photos.flatMap((p) => [p.url, p.thumb_url]);

export async function saveKwento(formData: FormData) {
	await requireAdmin();
	const id = uuidOrNull(formData.get("id"));
	const intent = (INTENTS as string[]).includes(String(formData.get("intent"))) ? (String(formData.get("intent")) as Intent) : "draft";

	const previous: KwentoEntry | null = id ? await adminGetKwento(id) : null;
	// Erased in another tab: its edit page is a 404, so the message goes to the list (Arvid m8).
	if (id && !previous) redirect("/admin/kwento?error=gone");
	// New stories get their id here, so kwento/<id>/ exists from the first save (spec §6.3).
	const entryId = previous?.id ?? crypto.randomUUID();
	const prev = previous?.status ?? "draft";

	// Archived (withdrawn) stories can only come back as drafts; their photos are gone.
	let status: "draft" | "published" = prev === "archived" ? "draft" : intent === "publish" ? "published" : intent === "save" && prev === "published" ? "published" : "draft";

	const schema = kwentoSaveSchema(entryId, previous);
	let parsed = schema.safeParse(formInput(formData, status, previous));
	let held = "";
	if (!parsed.success && status === "published") {
		// A live story is never saved in a state that breaks a publish rule: nothing is written.
		if (prev === "published") back(entryId, { error: `${errorCodes(parsed.error)},published` });
		// A draft keeps what was typed (as a draft) and says what's missing to publish (Arvid M2, as Bulletin).
		held = errorCodes(parsed.error);
		status = "draft";
		parsed = schema.safeParse(formInput(formData, status, previous));
	}
	if (!parsed.success) return back(previous?.id, { error: errorCodes(parsed.error) });

	const row = toKwentoRow(parsed.data);
	// B3: the row is built only from the parsed form plus server-set fields. kind follows the content (Arvid M2).
	const kind = kwentoKind({ body: row.body, photos: row.photos });
	// The slug is locked once the story has been published (spec §6.2.1); a new or never-published one follows the title.
	const slug = previous?.published_at ? previous.slug : await uniqueSlug("kwento_entries", row.slug || row.title, previous?.id);
	const now = new Date().toISOString();
	const published_at = status === "published" ? (previous?.published_at ?? now) : (previous?.published_at ?? null);
	const values = { ...row, slug, kind, status, published_at, archived_at: null };

	let savedId: string;
	try {
		savedId = await upsertRow("kwento_entries", previous?.id, values, { id: entryId });
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		console.error("[admin/kwento] save", message);
		return back(previous?.id, { error: dbErrorCode(message) });
	}

	// Sig B2: read back what the trigger kept. A silent consent reset means the editor and the DB disagree: say so.
	const db = createAdminClient();
	const { data: stored } = await db.from("kwento_entries").select("consent_named,photo_people,status").eq("id", savedId).maybeSingle();
	const drifted = !!stored && (stored.consent_named !== values.consent_named || (stored.photo_people ?? null) !== (values.photo_people ?? null) || stored.status !== status);
	if (drifted) console.error("[admin/kwento] consent reset by the database after save", savedId);

	// Tidy (spec §6.3, Sig m6): photos removed in this save go at once; unused files older than an hour (failed
	// batches, an editor closed without saving) go too. Never fatal: the story is saved either way.
	// Purge first (Arvid m5), so the cached page stops pointing at photos before they are deleted.
	revalidateContent("/kwento", "/admin/kwento", [slug, previous?.slug]);
	if (previous) {
		const keep = new Set(photoUrls(row.photos));
		const removed = photoUrls(previous.photos).filter((u) => !keep.has(u));
		await deleteKwentoUrls(savedId, removed).catch((e) => console.error("[admin/kwento] tidy", e instanceof Error ? e.message : e));
		await tidyKwentoPrefix(savedId, [...keep]).catch((e) => console.error("[admin/kwento] tidy", e instanceof Error ? e.message : e));
	}

	// Status changes get their own audit line (no title: Dana D4).
	if (!previous || status !== prev) {
		await audit({ kind: "admin", action: `kwento_entries.${status}`, entity: "kwento_entries", entityId: savedId, summary: `${previous ? prev : "new"} → ${status}` });
	}

	if (drifted) back(savedId, { error: "consent-reset" });
	if (held) back(savedId, { error: held, notice: "held" });
	// "publish" before "created": a new story can be published straight from the New story page.
	const notice = prev === "archived" ? "restored" : intent === "publish" ? "published" : !previous ? "created" : intent === "unpublish" ? "unpublished" : "saved";
	redirect(`${editPath(savedId)}?notice=${notice}`);
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Stores up to PHOTOS_PER_UPLOAD resized photos (slide + thumbnail each) for a saved story (spec §6.3: the editor
 * saves the draft first, then uploads in batches with progress). Each photo carries the browser's upload key, so a
 * retry never stores a second copy (Arvid m7). Returns the photos that were stored and, per key, the ones that
 * weren't; the editor adds the stored ones to its list. They are part of the story once it's saved.
 */
export async function uploadKwentoPhotosAction(formData: FormData): Promise<Result<{ stored: KwentoUpload[]; failed: { key: string; error: string }[] }>> {
	await requireAdmin();
	const id = uuidOrNull(formData.get("id"));
	if (!id) return { ok: false, error: "Save the story first." };
	try {
		const row = await adminGetKwento(id);
		if (!row) return { ok: false, error: "That story no longer exists." };
		if (row.status === "archived") return { ok: false, error: "This story was withdrawn. Restore it as a draft first." };
		const slides = formData.getAll("slide").filter((f): f is File => f instanceof File && f.size > 0);
		const thumbs = formData.getAll("thumb").filter((f): f is File => f instanceof File && f.size > 0);
		const keys = formData.getAll("key").map(String);
		if (!slides.length || slides.length !== thumbs.length || slides.length !== keys.length || slides.length > PHOTOS_PER_UPLOAD) return { ok: false, error: "Add the photos again." };
		const data = await uploadKwentoPhotos(
			row.id,
			slides.map((slide, i) => ({ key: keys[i], slide, thumb: thumbs[i] })),
		);
		// Sig S3: a Withdraw that landed during the upload has deleted the folder already; remove the new files too.
		if (data.stored.length) {
			const now = await adminGetKwento(row.id);
			if (!now || now.status === "archived") {
				await deleteKwentoUrls(row.id, data.stored.flatMap((p) => [p.url, p.thumb_url]));
				return { ok: false, error: "This story was withdrawn. Restore it as a draft first." };
			}
		}
		if (data.stored.length) {
			await audit({ kind: "admin", action: "media.upload", entity: "kwento_entries", entityId: row.id, summary: `Uploaded ${data.stored.length} story photo${data.stored.length === 1 ? "" : "s"}.` });
		}
		if (data.failed.length) console.error("[admin/kwento] upload", data.failed.map((f) => f.error).join(" | "));
		return { ok: true, data };
	} catch (e) {
		console.error("[admin/kwento] upload", e instanceof Error ? e.message : e);
		return { ok: false, error: e instanceof Error && /^Upload up to/.test(e.message) ? e.message : "Upload failed. Try again." };
	}
}

/**
 * Withdraw (spec §6.2.7, Arvid B1): archive (RLS hides it at once) → purge the pages → delete the R2 folder →
 * photos = [] → audit. Idempotent: pressed again on an archived story it retries the photo steps.
 */
export async function withdrawKwento(formData: FormData) {
	await requireAdmin();
	const id = uuidOrNull(formData.get("id"));
	const row = id ? await adminGetKwento(id) : null;
	if (!row) return redirect("/admin/kwento?error=gone");
	const db = createAdminClient();

	if (row.status !== "archived") {
		const { error } = await db.from("kwento_entries").update({ status: "archived", archived_at: new Date().toISOString() }).eq("id", row.id);
		if (error) {
			console.error("[admin/kwento] withdraw", error.message);
			back(row.id, { error: "withdraw" });
		}
	}
	purgeContent("kwento", [row.slug]);

	try {
		await deletePrefix("kwento", kwentoPrefix(row.id).slice("kwento/".length));
	} catch (e) {
		console.error("[admin/kwento] withdraw r2", e instanceof Error ? e.message : e);
		back(row.id, { error: "withdraw-r2" });
	}
	const { error: photosError } = await db.from("kwento_entries").update({ photos: [] }).eq("id", row.id);
	if (photosError) {
		console.error("[admin/kwento] withdraw photos", photosError.message);
		back(row.id, { error: "withdraw-photos" });
	}
	await audit({ kind: "admin", action: "kwento_entries.withdraw", entity: "kwento_entries", entityId: row.id, summary: `withdrawn; ${row.photos.length} photos deleted` });
	revalidatePath("/admin/kwento");
	redirect(`${editPath(row.id)}?notice=withdrawn`);
}

/**
 * Delete permanently, for an erasure request (spec §6.2.8, Sig M3, Dana D4): hide it first if it's live, purge, then
 * eraseKwentoEntry() deletes the R2 folder, the redirects, redacts the audit summaries, then deletes the row.
 */
export async function eraseKwento(formData: FormData) {
	await requireAdmin();
	const id = uuidOrNull(formData.get("id"));
	const row = id ? await adminGetKwento(id) : null;
	if (!row) return redirect("/admin/kwento?error=gone");

	if (row.status === "published") {
		const { error } = await createAdminClient().from("kwento_entries").update({ status: "archived", archived_at: new Date().toISOString() }).eq("id", row.id);
		if (error) {
			// Still live and nothing deleted: never the "nothing public is left" message (Arvid M3).
			console.error("[admin/kwento] erase hide", error.message);
			back(row.id, { error: "erase-hide" });
		}
	}
	purgeContent("kwento", [row.slug]);

	try {
		await eraseKwentoEntry(row.id, "request");
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		console.error("[admin/kwento] erase", message);
		back(row.id, { error: message.startsWith("R2:") ? "erase-r2" : "erase" });
	}
	purgeContent("kwento", [row.slug]);
	revalidatePath("/admin/kwento");
	redirect(`/admin/kwento?${new URLSearchParams({ notice: "erased", id: row.id })}`);
}
