/**
 * Kwentong Sari-Sari photo rules (spec v3 §6.3, Kay 2026-12-02), shared by the admin's in-browser resize, the upload
 * action's server checks and the wall's srcSet. No imports and no DOM, so the rules are unit-tested on their own
 * (tests/unit/kwento.spec.ts). The browser part (decode → canvas → WebP) is src/lib/kwento-resize.ts.
 */

/** Longest side of the slide (story page, viewer, 2× wall) and of the thumbnail (wall, viewer strip). */
export const SLIDE_MAX = 1200;
export const THUMB_MAX = 480;
/** Size budgets: encode at 0.8, then 0.7, then 0.6 while over budget (spec §6.3). */
export const SLIDE_BUDGET = 150 * 1024;
export const THUMB_BUDGET = 30 * 1024;
export const WEBP_QUALITIES = [0.8, 0.7, 0.6] as const;
/** Photos per upload call: a slide and a thumbnail each, so 4 files ≤ MAX_FILES_PER_UPLOAD (5). */
export const PHOTOS_PER_UPLOAD = 2;
/** Biggest accepted input file (an unresized phone photo). The resized files are far smaller. */
export const MAX_INPUT_MB = 40;

/** Accepted inputs (spec §6.3). HEIC is recognised only to explain how to export it. */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.heic,.heif";

export const PHOTO_MESSAGES = {
	hint: "JPEG, PNG or WebP. Any shape from wide (2:1) to tall (1:2). Photos are made smaller and location data is removed before upload. Use Chrome, Edge or Firefox.",
	shape: "Crop this photo to between 2:1 wide and 1:2 tall first.",
	heic: "This is an iPhone HEIC photo. Export it as JPEG first (Photos → File → Export).",
	noWebp: "Use Chrome, Edge or Firefox to add photos.",
	format: "Only JPEG, PNG or WebP photos can be added.",
	decode: "This photo couldn't be opened. Export it again as JPEG and try once more.",
	tooBig: `This file is over ${MAX_INPUT_MB} MB. Export a smaller JPEG first.`,
} as const;

/**
 * Scales (w, h) so the longest side is at most `max` (never enlarges). The same rounding as the spike Kay tested
 * (local/spikes/kwento-resize-spike.html), so a 4032×3024 photo becomes 1200×900 and 480×360.
 */
export function fitLongestSide(w: number, h: number, max: number): { width: number; height: number } {
	const scale = Math.min(1, max / Math.max(w, h));
	return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/**
 * Shape rule (Kay's default, 2026-12-02): anything from 2:1 wide to 1:2 tall is accepted as it is; nothing is cropped
 * automatically. 1% tolerance, so a "2:1" export that is a pixel off (4000×1999) isn't refused. Returns the refusal
 * message, or null when the shape is fine.
 */
export const MAX_ASPECT = 2;
const TOLERANCE = 1.01;
export function shapeProblem(w: number, h: number): string | null {
	if (!(w > 0 && h > 0)) return PHOTO_MESSAGES.decode;
	const ratio = w / h;
	return ratio > MAX_ASPECT * TOLERANCE || ratio < 1 / (MAX_ASPECT * TOLERANCE) ? PHOTO_MESSAGES.shape : null;
}

/** The thumbnail size stored for a slide of (width × height): what the wall's srcSet uses as its real width. */
export function thumbSizeOf(slide: { width: number; height: number }) {
	return fitLongestSide(slide.width, slide.height, THUMB_MAX);
}

/** Next quality to try, or null when the blob is within budget or the lowest quality was used (keep the last one). */
export function nextQuality(current: number, bytes: number, budget: number): number | null {
	if (bytes <= budget) return null;
	const i = WEBP_QUALITIES.indexOf(current as (typeof WEBP_QUALITIES)[number]);
	return i >= 0 && i < WEBP_QUALITIES.length - 1 ? WEBP_QUALITIES[i + 1] : null;
}

/* ------------------------------ Bytes ------------------------------ */

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to));

/** The real format of a file from its first bytes (never from the name or the reported type). */
export type SniffedFormat = "jpeg" | "png" | "webp" | "heic" | "other";
export function sniffImage(head: Uint8Array): SniffedFormat {
	if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
	if (head.length >= 8 && head[0] === 0x89 && ascii(head, 1, 4) === "PNG") return "png";
	if (head.length >= 12 && ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WEBP") return "webp";
	if (head.length >= 12 && ascii(head, 4, 8) === "ftyp" && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(ascii(head, 8, 12))) return "heic";
	return "other";
}

/**
 * A WebP file's RIFF chunks and canvas size. Null when the bytes aren't a well-formed WebP. Used by the kwento upload
 * action (Sig m5): the browser's canvas never writes EXIF or XMP, so a file that has them skipped the re-encode.
 */
export function webpInfo(b: Uint8Array): { chunks: string[]; width: number; height: number } | null {
	if (b.length < 20 || ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 12) !== "WEBP") return null;
	const chunks: string[] = [];
	let width = 0;
	let height = 0;
	let i = 12;
	while (i + 8 <= b.length) {
		const id = ascii(b, i, i + 4);
		const size = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
		const data = i + 8;
		if (data + size > b.length) return null; // truncated or lying about its size
		chunks.push(id.trim());
		if (id === "VP8X" && size >= 10) {
			width = 1 + (b[data + 4] | (b[data + 5] << 8) | (b[data + 6] << 16));
			height = 1 + (b[data + 7] | (b[data + 8] << 8) | (b[data + 9] << 16));
		} else if (id === "VP8 " && !width && size >= 10 && b[data + 3] === 0x9d && b[data + 4] === 0x01 && b[data + 5] === 0x2a) {
			width = (b[data + 6] | (b[data + 7] << 8)) & 0x3fff;
			height = (b[data + 8] | (b[data + 9] << 8)) & 0x3fff;
		} else if (id === "VP8L" && !width && size >= 5 && b[data] === 0x2f) {
			const bits = b[data + 1] | (b[data + 2] << 8) | (b[data + 3] << 16) | (b[data + 4] << 24);
			width = (bits & 0x3fff) + 1;
			height = ((bits >>> 14) & 0x3fff) + 1;
		}
		i = data + size + (size & 1);
	}
	return chunks.length && width && height ? { chunks, width, height } : null;
}

/** True when a WebP carries metadata (EXIF or XMP chunk). */
export const webpHasMetadata = (info: { chunks: string[] }) => info.chunks.some((c) => c === "EXIF" || c === "XMP");
