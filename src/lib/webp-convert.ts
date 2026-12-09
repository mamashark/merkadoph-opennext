/**
 * Media library: turns a JPG or PNG into a WebP in the browser before upload, so nobody has to convert photos on
 * another website first. Same method and helpers as the Kwentong Sari-Sari photos (src/lib/kwento-resize.ts): no
 * package and no CSP change; createImageBitmap (EXIF orientation applied) → canvas → WebP, which also drops EXIF and
 * GPS data. The server still accepts real WebP only (src/lib/media.ts), so this is a convenience, never the check.
 * The browser parts run only when called; the small pure helpers are unit-tested (tests/unit/webp-convert.spec.ts).
 */
import { canEncodeWebp, decode, encodeResized } from "@/lib/kwento-resize";
import { MAX_INPUT_MB, PHOTO_MESSAGES, sniffImage } from "@/lib/kwento-photos";
import { MAX_UPLOAD_BYTES, uploadProblem } from "@/lib/upload-rules";

/** Widest image the library keeps (the same 1200px the old Squoosh guide asked for). Never enlarges. */
export const CONVERT_MAX_WIDTH = 1200;
/** Tallest: 2× the width (a 1:2 portrait), which keeps a converted file well under 2 MB and WebP's 16,383px limit. */
export const CONVERT_MAX_HEIGHT = 2400;
/** Aim for this size; quality steps down 0.8 → 0.7 → 0.6 (WEBP_QUALITIES) while over it. */
const BUDGET = 300 * 1024;

export const CONVERT_MESSAGES = {
	safari: "This browser can't make WebP files (Safari). Use Chrome, Edge or Firefox, or upload WebP files.",
	heic: "is an iPhone HEIC photo. Export it as JPG first (Photos → File → Export), then upload that.",
	format: "only JPG, PNG or WebP images can be uploaded.",
	decode: "couldn't be opened. Export it again as JPG and try once more.",
	encode: "couldn't be converted. Export it smaller as JPG and try once more.",
	tooBig: `is over ${MAX_INPUT_MB} MB. Export a smaller JPG first.`,
} as const;

export type Converted = { file: File; from: { name: string; size: number }; converted: boolean };

/** "IMG_1234.JPG" → "IMG_1234.webp". */
export const webpName = (name: string) => `${name.replace(/\.[^./]+$/, "") || "image"}.webp`;

/** Scales (w, h) to fit CONVERT_MAX_WIDTH × CONVERT_MAX_HEIGHT, keeping the shape. Never enlarges. */
export function fitWithin(w: number, h: number): { width: number; height: number } {
	const scale = Math.min(1, CONVERT_MAX_WIDTH / w, CONVERT_MAX_HEIGHT / h);
	return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** 3.4 MB / 210 KB, for the status line. */
export const formatSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** "photo.jpg 3.4 MB → photo.webp 210 KB". */
export function describe(c: Converted): string {
	return c.converted
		? `${c.from.name} ${formatSize(c.from.size)} → ${c.file.name} ${formatSize(c.file.size)}`
		: `${c.file.name} ${formatSize(c.file.size)} (already WebP)`;
}

let webpSupport: Promise<boolean> | null = null;

/**
 * One picked file → a WebP ready for the media library. A real WebP within the size limit is passed through
 * untouched (someone may have prepared it carefully); JPG, PNG and oversize WebP are resized and re-encoded.
 * Throws an Error with a message for the person (file name first).
 */
export async function toWebp(file: File): Promise<Converted> {
	const from = { name: file.name, size: file.size };
	const fail = (msg: string) => new Error(`${file.name} ${msg}`);
	if (file.size > MAX_INPUT_MB * 1024 * 1024) throw fail(CONVERT_MESSAGES.tooBig);
	const format = sniffImage(new Uint8Array(await file.slice(0, 32).arrayBuffer()));
	if (format === "heic") throw fail(CONVERT_MESSAGES.heic);
	if (format === "other") throw new Error(`${file.name}: ${CONVERT_MESSAGES.format}`);
	if (format === "webp" && file.size <= MAX_UPLOAD_BYTES) {
		// Keep it, but make sure the name and type match what the server checks.
		const ok = /\.webp$/i.test(file.name) && file.type === "image/webp";
		return { file: ok ? file : new File([file], webpName(file.name), { type: "image/webp" }), from, converted: false };
	}

	// Only now is the encoder needed (checked once per page; Safari returns PNG instead of WebP).
	webpSupport ??= canEncodeWebp();
	if (!(await webpSupport)) throw new Error(CONVERT_MESSAGES.safari);

	let src;
	try {
		src = await decode(file);
	} catch {
		throw fail(CONVERT_MESSAGES.decode);
	}
	try {
		const { width, height } = fitWithin(src.width, src.height);
		let blob: Blob;
		try {
			blob = await encodeResized(src, width, height, BUDGET);
		} catch (err) {
			throw err instanceof Error && err.message === PHOTO_MESSAGES.noWebp ? new Error(CONVERT_MESSAGES.safari) : fail(CONVERT_MESSAGES.encode);
		}
		return { file: new File([blob], webpName(file.name), { type: "image/webp" }), from, converted: true };
	} finally {
		src.close();
	}
}

/**
 * Converts a picked batch, all or nothing: returns the WebP files in order, or the first problem as an Error.
 * Each result is checked against the server's upload rules, so a problem shows before anything is sent.
 */
export async function convertBatch(files: File[]): Promise<Converted[]> {
	const out: Converted[] = [];
	for (const f of files) out.push(await toWebp(f)); // one at a time: phone photos are big in memory
	const problem = out.map((c) => uploadProblem(c.file)).find(Boolean);
	if (problem) throw new Error(problem);
	return out;
}
