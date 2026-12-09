/**
 * Media library: turns a JPG or PNG into a WebP in the browser before upload, so nobody has to convert photos on
 * another website first. Same method as the Kwentong Sari-Sari photos (src/lib/kwento-resize.ts): no package and no
 * CSP change; createImageBitmap (EXIF orientation applied) → canvas → WebP, which also drops EXIF and GPS data.
 * The server still accepts real WebP only (src/lib/media.ts), so this is a convenience, never the check.
 * Browser only: import it from client components.
 */
import { canEncodeWebp, canvasOf, decode, encode } from "@/lib/kwento-resize";
import { sniffImage } from "@/lib/kwento-photos";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-rules";

/** Widest image the library keeps (the same 1200px the old Squoosh guide asked for). Never enlarges. */
export const CONVERT_MAX_WIDTH = 1200;
/** Aim for this size; quality steps down 0.8 → 0.7 → 0.6 while over it. */
const BUDGET = 300 * 1024;
const QUALITIES = [0.8, 0.7, 0.6];
/** Biggest original accepted (an unresized phone photo or camera export). */
const MAX_INPUT_MB = 40;

export const CONVERT_MESSAGES = {
	safari: "This browser can't make WebP files (Safari). Use Chrome, Edge or Firefox, or upload WebP files.",
	heic: "is an iPhone HEIC photo. Export it as JPG first (Photos → File → Export), then upload that.",
	format: "only JPG, PNG or WebP images can be uploaded.",
	decode: "couldn't be opened. Export it again as JPG and try once more.",
	tooBig: `is over ${MAX_INPUT_MB} MB. Export a smaller JPG first.`,
} as const;

export type Converted = { file: File; from: { name: string; size: number }; converted: boolean };

const webpName = (name: string) => `${name.replace(/\.[^./]+$/, "") || "image"}.webp`;

/**
 * One picked file → a WebP ready for the media library. A WebP within the size limit is passed through untouched
 * (someone may have prepared it carefully); JPG, PNG and oversize WebP are resized to 1200px wide at most and
 * re-encoded. Throws an Error with a message for the person (file name first).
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

	let src;
	try {
		src = await decode(file);
	} catch {
		throw fail(CONVERT_MESSAGES.decode);
	}
	try {
		const scale = Math.min(1, CONVERT_MAX_WIDTH / src.width);
		const width = Math.max(1, Math.round(src.width * scale));
		const height = Math.max(1, Math.round(src.height * scale));
		const canvas = canvasOf(width, height);
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
		if (!ctx) throw fail(CONVERT_MESSAGES.decode);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(src.image, 0, 0, width, height);
		let blob: Blob | null = null;
		for (const q of QUALITIES) {
			blob = await encode(canvas, q);
			if (blob.type !== "image/webp") throw new Error(CONVERT_MESSAGES.safari);
			if (blob.size <= BUDGET) break;
		}
		return { file: new File([blob!], webpName(file.name), { type: "image/webp" }), from, converted: true };
	} finally {
		src.close();
	}
}

/**
 * Converts a picked batch, all or nothing: returns the WebP files in order, or the first problem as an Error.
 * Checks once that the browser can make WebP, so Safari gets one clear message instead of one per file.
 */
export async function convertBatch(files: File[]): Promise<Converted[]> {
	const needsEncoder = files.some((f) => !/\.webp$/i.test(f.name) || f.size > MAX_UPLOAD_BYTES);
	if (needsEncoder && !(await canEncodeWebp())) throw new Error(CONVERT_MESSAGES.safari);
	const out: Converted[] = [];
	for (const f of files) out.push(await toWebp(f)); // one at a time: phone photos are big in memory
	return out;
}

/** "photo.jpg 3.4 MB → photo.webp 210 KB" for the status line. */
export function describe(c: Converted): string {
	const size = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
	return c.converted ? `${c.from.name} ${size(c.from.size)} → ${c.file.name} ${size(c.file.size)}` : `${c.file.name} ${size(c.file.size)} (already WebP)`;
}
