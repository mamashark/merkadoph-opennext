import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { MEDIA_URL } from "@/lib/env";
import { MAX_FILES_PER_UPLOAD, MAX_UPLOAD_BYTES, uploadProblem, VIDEO_TYPES, videoProblem } from "@/lib/upload-rules";
import { webpHasMetadata, webpInfo } from "@/lib/kwento-photos";

// Callers must have passed requireAdmin(): everything here writes to the public media bucket.

/** True when the bytes really are a WebP file ("RIFF" .... "WEBP"), whatever the name or reported type says. */
function isWebpBytes(buf: ArrayBuffer): boolean {
	const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
	const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
	return b.length === 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
}

/** The real container of a video file ("ftyp" box = MP4, EBML header = WebM), or null. Never trusts the name alone. */
function videoKind(buf: ArrayBuffer): "mp4" | "webm" | null {
	const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength));
	if (b.length >= 8 && String.fromCharCode(...b.slice(4, 8)) === "ftyp") return "mp4";
	if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
	return null;
}

/** Marker object for empty folders (R2, like Supabase Storage, only has keys; a folder exists while something is in it). */
const PLACEHOLDER = ".emptyFolderPlaceholder";

/**
 * Top-level "buckets" of the media library. Since the move to Cloudflare R2 (2026-11-27) they are key prefixes in
 * the one R2 bucket `merkadoph-media` (binding MEDIA), so every old Supabase path kept its place: `blogs/<path>`.
 */
const BUCKETS = ["blogs"] as const;
/**
 * Prefixes shown in Admin → Media but never written there (Sig M4): no upload, new folder or delete. Kwentong
 * Sari-Sari photos are written only by the kwento upload action (random keys, a one-day cache) and deleted only by
 * the kwento withdraw / delete / tidy steps, so a photo can always leave the caches within a day after withdrawal.
 */
const LIST_ONLY_BUCKETS = ["kwento"] as const;

/** One year, never revalidated: file names are never reused (uploads never overwrite). */
const CACHE_CONTROL = "public, max-age=31536000, immutable";
/** Kwento photos (Arvid B1, Kay #8): a day, no `immutable`, so a withdrawn photo leaves edge and browser caches within 24 h. */
export const KWENTO_CACHE_CONTROL = "public, max-age=86400";

async function r2(): Promise<R2Bucket> {
	const bucket = getCloudflareContext().env.MEDIA as R2Bucket | undefined;
	if (!bucket) throw new Error("Media storage (R2 binding MEDIA) is not configured.");
	return bucket;
}

export type MediaFile = {
	name: string;
	path: string;
	url: string;
	size: number;
	type: string;
	updatedAt: string | null;
};

export type MediaListing = {
	bucket: string;
	path: string;
	folders: string[];
	files: MediaFile[];
};

/** Normalises a folder path and rejects traversal or odd characters. Returns "" for the bucket root. */
export function cleanFolder(input: string | null | undefined): string {
	const segments = String(input ?? "")
		.split("/")
		.map((s) => s.trim())
		.filter(Boolean);
	if (segments.some((s) => s === "." || s === ".." || !/^[\w .-]+$/.test(s))) throw new Error("Invalid folder path.");
	return segments.join("/");
}

function cleanFileName(name: string): string {
	const dot = name.lastIndexOf(".");
	const base = (dot > 0 ? name.slice(0, dot) : name)
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
	const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
	return `${base || "image"}${ext ? "." + ext : ""}`;
}

/** The writable buckets; with `listOnly`, also the ones Admin → Media may only list (the media page, not the picker). */
export async function listBuckets(opts: { listOnly?: boolean } = {}): Promise<string[]> {
	return opts.listOnly ? [...BUCKETS, ...LIST_ONLY_BUCKETS] : [...BUCKETS];
}

export const isListOnlyBucket = (bucket: string) => (LIST_ONLY_BUCKETS as readonly string[]).includes(bucket);

/** A bucket uploads, deletes and new folders may write to. List-only buckets are refused here (Sig M4). */
export async function assertBucket(bucket: string): Promise<string> {
	if (!(BUCKETS as readonly string[]).includes(bucket)) throw new Error(`Unknown media bucket: ${bucket}`);
	return bucket;
}

export function publicUrl(bucket: string, path: string): string {
	return `${MEDIA_URL}/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export async function listFolder(bucket: string, folder: string): Promise<MediaListing> {
	const path = cleanFolder(folder);
	const prefix = `${bucket}/${path ? `${path}/` : ""}`;
	const store = await r2();
	const folders: string[] = [];
	const files: MediaFile[] = [];
	let cursor: string | undefined;
	// Up to 1000 files per folder, as before. `include` is needed for the content type.
	do {
		const page = await store.list({ prefix, delimiter: "/", cursor, limit: 1000, include: ["httpMetadata"] });
		for (const p of page.delimitedPrefixes) folders.push(p.slice(prefix.length).replace(/\/$/, ""));
		for (const obj of page.objects) {
			const name = obj.key.slice(prefix.length);
			if (name === PLACEHOLDER) continue;
			const filePath = path ? `${path}/${name}` : name;
			files.push({
				name,
				path: filePath,
				url: publicUrl(bucket, filePath),
				size: obj.size,
				type: obj.httpMetadata?.contentType ?? "",
				updatedAt: obj.uploaded.toISOString(),
			});
		}
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor && files.length < 1000);
	folders.sort((a, b) => a.localeCompare(b));
	// Newest first, like the Supabase listing was.
	files.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
	return { bucket, path, folders, files };
}

/** Writes a new object only if the key is free (If-None-Match: *). Returns false on a name clash. */
async function putNew(key: string, body: ArrayBuffer | Blob, contentType: string, opts: { cacheControl?: string } = {}): Promise<boolean> {
	const store = await r2();
	const written = await store.put(key, body, {
		httpMetadata: { contentType, cacheControl: opts.cacheControl ?? CACHE_CONTROL },
		onlyIf: new Headers({ "If-None-Match": "*" }),
	});
	return written !== null;
}

/** Tries the clean name, then up to four random suffixes, so an upload never overwrites a file. */
async function uploadUnique(prefix: string, cleanName: string, body: ArrayBuffer | Blob, contentType: string): Promise<string> {
	for (let attempt = 0; attempt < 5; attempt++) {
		const name = attempt === 0 ? cleanName : cleanName.replace(/(\.[a-z0-9]+)?$/, `-${Math.random().toString(36).slice(2, 7)}$1`);
		if (await putNew(`${prefix}${name}`, body, contentType)) return name;
	}
	throw new Error(`${cleanName}: couldn't find a free file name.`);
}

export async function uploadImages(bucket: string, folder: string, files: File[]): Promise<MediaFile[]> {
	const path = cleanFolder(folder);
	const uploaded: MediaFile[] = [];

	// Validate the whole batch first so nothing is uploaded when any file is rejected.
	if (files.length > MAX_FILES_PER_UPLOAD) throw new Error(`Upload up to ${MAX_FILES_PER_UPLOAD} images at a time.`);
	const bodies: ArrayBuffer[] = [];
	for (const file of files) {
		const problem = uploadProblem(file);
		if (problem) throw new Error(problem);
		const body = await file.arrayBuffer();
		if (!isWebpBytes(body)) throw new Error(`${file.name}: this isn't a real WebP image (it may be a renamed JPG/PNG). Convert it to WebP first.`);
		bodies.push(body);
	}

	const prefix = `${bucket}/${path ? `${path}/` : ""}`;
	for (const [i, file] of files.entries()) {
		const name = await uploadUnique(prefix, cleanFileName(file.name), bodies[i], "image/webp");
		const filePath = path ? `${path}/${name}` : name;
		uploaded.push({ name, path: filePath, url: publicUrl(bucket, filePath), size: file.size, type: "image/webp", updatedAt: new Date().toISOString() });
	}
	return uploaded;
}

/** Folder videos go into, in the first bucket. */
const VIDEO_FOLDER = "videos";

/** Uploads one MP4 / WebM (blog video / reel) to the media library. Never overwrites an existing file. */
export async function uploadVideo(file: File): Promise<MediaFile> {
	const problem = videoProblem(file);
	if (problem) throw new Error(problem);
	// Only the first bytes are read to check the format (Sig F3).
	const kind = videoKind(await file.slice(0, 12).arrayBuffer());
	const ext = file.name.split(".").pop()?.toLowerCase();
	if (!kind || kind !== ext) throw new Error(`${file.name}: this isn't a real ${ext?.toUpperCase() ?? "MP4/WebM"} video (it may be renamed). Export it again as MP4 or WebM.`);
	const [bucket] = BUCKETS;
	const name = await uploadUnique(`${bucket}/${VIDEO_FOLDER}/`, cleanFileName(file.name), file, VIDEO_TYPES[kind]);
	const filePath = `${VIDEO_FOLDER}/${name}`;
	return { name, path: filePath, url: publicUrl(bucket, filePath), size: file.size, type: VIDEO_TYPES[kind], updatedAt: new Date().toISOString() };
}

export async function deleteFile(bucket: string, filePath: string): Promise<void> {
	const segments = filePath.split("/");
	const name = segments.pop() ?? "";
	const folder = cleanFolder(segments.join("/"));
	if (!name || name === "." || name === ".." || name.includes("/")) throw new Error("Invalid file path.");
	await (await r2()).delete(`${bucket}/${folder ? `${folder}/${name}` : name}`);
}

export async function createFolder(bucket: string, parent: string, name: string): Promise<string> {
	const slug = name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	if (!slug) throw new Error("Folder name must contain letters or numbers.");
	const path = cleanFolder(parent ? `${parent}/${slug}` : slug);
	await (await r2()).put(`${bucket}/${path}/${PLACEHOLDER}`, new Uint8Array(0), { httpMetadata: { contentType: "text/plain" } });
	return path;
}

/* ------------------------------ Kwentong Sari-Sari ------------------------------ */

const UUID_RE = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** The only prefix shape the kwento code may delete (Sig M3): one story's folder, never `kwento/` or `kwento//`. */
const KWENTO_PREFIX = new RegExp(`^kwento/${UUID_RE}/$`);
const KWENTO_KEY = new RegExp(`^kwento/(${UUID_RE})/${UUID_RE}(-thumb)?\\.webp$`);

/** The R2 folder of one story. Built only from the DB row's id. */
export function kwentoPrefix(entryId: string): string {
	const prefix = `kwento/${entryId}/`;
	if (!KWENTO_PREFIX.test(prefix)) throw new Error("Invalid story id for media.");
	return prefix;
}

/** A kwento photo URL → its R2 key, or null when it isn't a photo file of `entryId`. */
export function kwentoKeyOf(entryId: string, url: string): string | null {
	const base = `${MEDIA_URL}/`;
	if (!url.startsWith(base)) return null;
	const key = url.slice(base.length);
	const m = KWENTO_KEY.exec(key);
	return m && m[1] === entryId ? key : null;
}

/**
 * Deletes every object under `<bucket>/<prefix>` (R2 list + delete, paged, ≤ 1000 keys per delete). Only one kwento
 * story's folder is allowed (Sig M3): the full prefix must be `kwento/<uuid>/`, checked here as well as by the caller,
 * so an empty or malformed id can never delete every story's photos. Idempotent: an empty folder deletes nothing.
 * Returns the number of objects deleted.
 */
export async function deletePrefix(bucket: string, prefix: string): Promise<number> {
	const full = `${bucket}/${prefix}`;
	if (!KWENTO_PREFIX.test(full)) throw new Error("deletePrefix: only a kwento/<story id>/ folder can be deleted.");
	const store = await r2();
	let deleted = 0;
	let cursor: string | undefined;
	do {
		const page = await store.list({ prefix: full, cursor, limit: 1000 });
		const keys = page.objects.map((o) => o.key).filter((k) => k.startsWith(full));
		if (keys.length) {
			await store.delete(keys);
			deleted += keys.length;
		}
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
	return deleted;
}

/** Deletes the given kwento photo URLs of one story (tidy on save, Sig m6: only the photos this save removed). */
export async function deleteKwentoUrls(entryId: string, urls: string[]): Promise<number> {
	const keys = [...new Set(urls.map((u) => kwentoKeyOf(entryId, u)).filter((k): k is string => !!k))];
	if (keys.length) await (await r2()).delete(keys);
	return keys.length;
}

/**
 * Tidy on save (spec §6.3, Sig m6): deletes files in one story's folder that `keepUrls` doesn't use and that were
 * uploaded more than `minAgeMs` ago, so photos from a failed batch or an unsaved editor are cleared without racing
 * an upload still waiting for its save in another tab. Returns the number deleted.
 */
export async function tidyKwentoPrefix(entryId: string, keepUrls: string[], minAgeMs = 60 * 60 * 1000): Promise<number> {
	const full = kwentoPrefix(entryId);
	const keep = new Set(keepUrls.map((u) => kwentoKeyOf(entryId, u)).filter(Boolean));
	const store = await r2();
	const cutoff = Date.now() - minAgeMs;
	const stale: string[] = [];
	let cursor: string | undefined;
	do {
		const page = await store.list({ prefix: full, cursor, limit: 1000 });
		for (const o of page.objects) if (o.key.startsWith(full) && !keep.has(o.key) && o.uploaded.getTime() < cutoff) stale.push(o.key);
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
	for (let i = 0; i < stale.length; i += 1000) await store.delete(stale.slice(i, i + 1000));
	return stale.length;
}

export type KwentoUpload = { url: string; thumb_url: string; width: number; height: number };

/**
 * Stores resized kwento photos: `pairs` of (slide, thumbnail) WebP files made by the admin's browser. Checks every
 * file first (real WebP, ≤ 2 MB, no EXIF/XMP chunk (Sig m5), slide ≤ 1200 and thumbnail ≤ 480 on the longest side),
 * then writes `kwento/<id>/<uuid>.webp` + `…-thumb.webp` with a one-day cache and never over an existing key (B5).
 * Width and height come from the slide file itself. Each pair is written on its own: the result lists what worked.
 */
export async function uploadKwentoPhotos(entryId: string, pairs: Array<{ slide: File; thumb: File }>): Promise<KwentoUpload[]> {
	const prefix = kwentoPrefix(entryId);
	if (pairs.length * 2 > MAX_FILES_PER_UPLOAD) throw new Error(`Upload up to ${Math.floor(MAX_FILES_PER_UPLOAD / 2)} photos at a time.`);
	const checked: Array<{ slide: ArrayBuffer; thumb: ArrayBuffer; width: number; height: number }> = [];
	for (const [n, { slide, thumb }] of pairs.entries()) {
		const files = [
			{ file: slide, max: 1200 },
			{ file: thumb, max: 480 },
		];
		const bodies: ArrayBuffer[] = [];
		let size = { width: 0, height: 0 };
		for (const { file, max } of files) {
			if (file.size > MAX_UPLOAD_BYTES) throw new Error(`Photo ${n + 1} is too large after resizing. Try again.`);
			const body = await file.arrayBuffer();
			const info = webpInfo(new Uint8Array(body));
			if (!info) throw new Error(`Photo ${n + 1}: this isn't a WebP made by the photo picker. Add it again.`);
			if (webpHasMetadata(info)) throw new Error(`Photo ${n + 1} still carries camera metadata. Add it again with the photo picker.`);
			if (Math.max(info.width, info.height) > max) throw new Error(`Photo ${n + 1} wasn't resized. Add it again with the photo picker.`);
			if (max === 1200) size = { width: info.width, height: info.height };
			bodies.push(body);
		}
		checked.push({ slide: bodies[0], thumb: bodies[1], ...size });
	}
	const out: KwentoUpload[] = [];
	for (const c of checked) {
		const id = crypto.randomUUID();
		const opts = { cacheControl: KWENTO_CACHE_CONTROL };
		// A fresh UUID never clashes in practice; If-None-Match still guarantees nothing is overwritten.
		if (!(await putNew(`${prefix}${id}.webp`, c.slide, "image/webp", opts))) throw new Error("Couldn't store a photo (key taken). Try again.");
		if (!(await putNew(`${prefix}${id}-thumb.webp`, c.thumb, "image/webp", opts))) throw new Error("Couldn't store a thumbnail (key taken). Try again.");
		out.push({ url: `${MEDIA_URL}/${prefix}${id}.webp`, thumb_url: `${MEDIA_URL}/${prefix}${id}-thumb.webp`, width: c.width, height: c.height });
	}
	return out;
}

export function formatBytes(bytes: number): string {
	if (!bytes) return "—";
	const units = ["B", "KB", "MB", "GB"];
	const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
	return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
