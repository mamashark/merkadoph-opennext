/**
 * In-browser photo resize for Kwentong Sari-Sari (spec v3 §6.3; the approach Kay tested in
 * local/spikes/kwento-resize-spike.html on Chrome). No package and no CSP change: createImageBitmap (EXIF orientation
 * applied) → canvas → WebP. Re-encoding from pixels drops EXIF, GPS included. The rules (sizes, budgets, shape,
 * messages) are in src/lib/kwento-photos.ts. Browser only: import it from client components.
 */
import {
	MAX_INPUT_MB,
	PHOTO_MESSAGES,
	SLIDE_BUDGET,
	SLIDE_MAX,
	THUMB_BUDGET,
	THUMB_MAX,
	WEBP_QUALITIES,
	fitLongestSide,
	nextQuality,
	shapeProblem,
	sniffImage,
} from "@/lib/kwento-photos";

export type Source = { image: CanvasImageSource; width: number; height: number; close: () => void };

const hasOffscreen = () => typeof OffscreenCanvas === "function" && typeof OffscreenCanvas.prototype.convertToBlob === "function";

export function canvasOf(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
	if (hasOffscreen()) return new OffscreenCanvas(w, h);
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	return c;
}

export function encode(canvas: OffscreenCanvas | HTMLCanvasElement, quality: number): Promise<Blob> {
	if ("convertToBlob" in canvas) return canvas.convertToBlob({ type: "image/webp", quality });
	return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(PHOTO_MESSAGES.noWebp))), "image/webp", quality));
}

/**
 * Can this browser encode WebP? Safari (26.6, Kay's test) returns a PNG instead, silently. Checked once on a tiny
 * canvas; the editor then shows "Use Chrome, Edge or Firefox to add photos" and disables the picker.
 */
export async function canEncodeWebp(): Promise<boolean> {
	try {
		const c = canvasOf(2, 2);
		const ctx = c.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
		if (!ctx) return false;
		ctx.fillRect(0, 0, 2, 2);
		return (await encode(c, 0.8)).type === "image/webp";
	} catch {
		return false;
	}
}

export async function decode(file: File): Promise<Source> {
	try {
		const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
		return { image: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
	} catch {
		// Fallback: <img> decoding applies the EXIF orientation by default in current browsers.
		const url = URL.createObjectURL(file);
		try {
			const img = new Image();
			img.src = url;
			await img.decode();
			return { image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
		} catch {
			URL.revokeObjectURL(url);
			throw new Error(PHOTO_MESSAGES.decode);
		}
	}
}

/**
 * Draws a decoded image at (width × height) and encodes it as WebP, stepping the quality down (WEBP_QUALITIES) while
 * over `budget` bytes. Shared by the kwento photos and the media library upload (src/lib/webp-convert.ts).
 */
export async function encodeResized(src: Source, width: number, height: number, budget: number): Promise<Blob> {
	const canvas = canvasOf(width, height);
	const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
	if (!ctx) throw new Error(PHOTO_MESSAGES.decode);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(src.image, 0, 0, width, height);
	let quality: number | null = WEBP_QUALITIES[0];
	let blob: Blob | null = null;
	while (quality !== null) {
		blob = await encode(canvas, quality);
		if (blob.type !== "image/webp") throw new Error(PHOTO_MESSAGES.noWebp);
		quality = nextQuality(quality, blob.size, budget);
	}
	return blob!;
}

async function resized(src: Source, max: number, budget: number): Promise<{ blob: Blob; width: number; height: number }> {
	const { width, height } = fitLongestSide(src.width, src.height, max);
	return { blob: await encodeResized(src, width, height, budget), width, height };
}

export type PreparedPhoto = { slide: Blob; thumb: Blob; width: number; height: number };

/**
 * One photo → a 1200px slide and a 480px thumbnail (longest side) as WebP, within 150 / 30 KB where the quality steps
 * allow. Throws an Error whose message is one of PHOTO_MESSAGES (HEIC, shape, no WebP, can't decode, too big).
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
	if (file.size > MAX_INPUT_MB * 1024 * 1024) throw new Error(PHOTO_MESSAGES.tooBig);
	const format = sniffImage(new Uint8Array(await file.slice(0, 32).arrayBuffer()));
	if (format === "heic") throw new Error(PHOTO_MESSAGES.heic);
	if (format === "other") throw new Error(PHOTO_MESSAGES.format);
	const src = await decode(file);
	try {
		const problem = shapeProblem(src.width, src.height);
		if (problem) throw new Error(problem);
		const slide = await resized(src, SLIDE_MAX, SLIDE_BUDGET);
		const thumb = await resized(src, THUMB_MAX, THUMB_BUDGET);
		return { slide: slide.blob, thumb: thumb.blob, width: slide.width, height: slide.height };
	} finally {
		src.close();
	}
}
