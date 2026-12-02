import { test, expect } from "@playwright/test";
import { checkPhotoPair, isUploadKey, PHOTO_MESSAGES, photoPairProblem, storePhotoPairs, thumbUrlOf, uploadPairProblem, type PutIfAbsent } from "../../src/lib/kwento-photos";

/* Kwento photo uploads on the server (Arvid m6, m7): pairing, shape re-check, idempotent writes. No network. */

const bytes = (...parts: Array<string | number[]>) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
const vp8 = (w: number, h: number) => [0, 0, 0, 0x9d, 0x01, 0x2a, w & 255, (w >> 8) & 0x3f, h & 255, (h >> 8) & 0x3f];
function webp(w: number, h: number, extra: Array<[string, number[]]> = []) {
	const chunks: Array<[string, number[]]> = [["VP8 ", vp8(w, h)], ...extra];
	const body = chunks.flatMap(([id, data]) => [...[...id].map((c) => c.charCodeAt(0)), ...u32(data.length), ...data, ...(data.length & 1 ? [0] : [])]);
	return bytes("RIFF", u32(4 + body.length), "WEBP", body);
}

const K1 = "0b1e6d1c-5f0a-4c55-9a43-0d6d2c3e4f51";
const K2 = "7c2f8a90-1d3b-4e6f-8a1b-2c3d4e5f6a7b";
const BASE = "https://media.example/kwento/11111111-2222-4333-8444-555555555555/";

/** An in-memory bucket with If-None-Match semantics, counting real writes. */
function bucket(failOn?: string) {
	const files = new Map<string, Uint8Array>();
	let writes = 0;
	const put: PutIfAbsent = async (name, body) => {
		if (name === failOn) throw new Error("R2 down");
		if (files.has(name)) return "exists";
		files.set(name, body);
		writes++;
		return "created";
	};
	return { files, put, writes: () => writes };
}

test.describe("thumb pairing (m6)", () => {
	const url = `${BASE}${K1}.webp`;
	test("a slide and its own thumbnail pass", () => {
		expect(thumbUrlOf(url)).toBe(`${BASE}${K1}-thumb.webp`);
		expect(photoPairProblem(url, thumbUrlOf(url))).toBeNull();
	});
	test("another photo's thumbnail, a thumb as the slide, or a non-uuid name are refused", () => {
		expect(photoPairProblem(url, `${BASE}${K2}-thumb.webp`)).not.toBeNull();
		expect(photoPairProblem(`${BASE}${K1}-thumb.webp`, `${BASE}${K1}-thumb-thumb.webp`)).not.toBeNull();
		expect(photoPairProblem(`${BASE}photo.webp`, `${BASE}photo-thumb.webp`)).not.toBeNull();
		expect(photoPairProblem(url, url)).not.toBeNull();
	});
});

test.describe("server shape re-check (m7)", () => {
	test("uploadPairProblem: shape from the files, thumbnail of the same photo", () => {
		expect(uploadPairProblem({ width: 1200, height: 900 }, { width: 480, height: 360 })).toBeNull();
		expect(uploadPairProblem({ width: 600, height: 1200 }, { width: 240, height: 480 })).toBeNull();
		expect(uploadPairProblem({ width: 1200, height: 500 }, { width: 480, height: 200 })).toBe(PHOTO_MESSAGES.shape); // 2.4:1
		expect(uploadPairProblem({ width: 400, height: 1200 }, { width: 160, height: 480 })).toBe(PHOTO_MESSAGES.shape); // 1:3
		expect(uploadPairProblem({ width: 1200, height: 900 }, { width: 480, height: 480 })).not.toBeNull(); // other shape
		expect(uploadPairProblem({ width: 400, height: 300 }, { width: 480, height: 360 })).not.toBeNull(); // thumb bigger
		expect(uploadPairProblem({ width: 1200, height: 899 }, { width: 480, height: 360 })).toBeNull(); // rounding is fine
	});
	test("checkPhotoPair reads the sizes from the WebP bytes", () => {
		expect(checkPhotoPair(1, webp(1200, 900), webp(480, 360))).toEqual({ width: 1200, height: 900 });
		expect(checkPhotoPair(1, webp(1200, 400), webp(480, 160))).toBe(`Photo 1: ${PHOTO_MESSAGES.shape}`);
		expect(checkPhotoPair(2, webp(1600, 1200), webp(480, 360))).toMatch(/^Photo 2 wasn't resized/);
		expect(checkPhotoPair(1, webp(1200, 900, [["EXIF", [1, 2]]]), webp(480, 360))).toMatch(/camera metadata/);
		expect(checkPhotoPair(1, bytes([0xff, 0xd8, 0xff]), webp(480, 360))).toMatch(/isn't a WebP/);
	});
});

test.describe("storePhotoPairs (m7, idempotent)", () => {
	const good = (key: string) => ({ key, slide: webp(1200, 900), thumb: webp(480, 360) });

	test("stores each pair under its key and returns URLs and sizes", async () => {
		const b = bucket();
		const res = await storePhotoPairs([good(K1), good(K2)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		expect(res.failed).toEqual([]);
		expect(res.stored).toEqual([
			{ key: K1, url: `${BASE}${K1}.webp`, thumb_url: `${BASE}${K1}-thumb.webp`, width: 1200, height: 900 },
			{ key: K2, url: `${BASE}${K2}.webp`, thumb_url: `${BASE}${K2}-thumb.webp`, width: 1200, height: 900 },
		]);
		expect(b.writes()).toBe(4);
	});

	test("a retry with the same keys stores nothing new and reports the same URLs", async () => {
		const b = bucket();
		const first = await storePhotoPairs([good(K1)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		const retry = await storePhotoPairs([good(K1)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		expect(retry.stored).toEqual(first.stored);
		expect(b.writes()).toBe(2);
		expect(b.files.size).toBe(2);
	});

	test("a retry after the thumbnail failed writes only the thumbnail", async () => {
		const failing = bucket(`${K1}-thumb.webp`);
		const first = await storePhotoPairs([good(K1)], { base: BASE, put: failing.put, maxBytes: 2_000_000 });
		expect(first.stored).toEqual([]);
		expect(first.failed.map((f) => f.key)).toEqual([K1]);
		const b = bucket();
		for (const [k, v] of failing.files) b.files.set(k, v);
		const retry = await storePhotoPairs([good(K1)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		expect(retry.stored.map((s) => s.key)).toEqual([K1]);
		expect(b.writes()).toBe(1);
		expect([...b.files.keys()].sort()).toEqual([`${K1}-thumb.webp`, `${K1}.webp`]);
	});

	test("one bad pair doesn't lose the other", async () => {
		const b = bucket();
		const res = await storePhotoPairs([{ key: K1, slide: webp(1200, 400), thumb: webp(480, 160) }, good(K2)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		expect(res.stored.map((s) => s.key)).toEqual([K2]);
		expect(res.failed).toEqual([{ key: K1, error: `Photo 1: ${PHOTO_MESSAGES.shape}` }]);
		expect(b.files.has(`${K1}.webp`)).toBe(false);
	});

	test("invalid or repeated keys and oversized files are refused", async () => {
		const b = bucket();
		expect(isUploadKey(K1)).toBe(true);
		expect(isUploadKey("../x")).toBe(false);
		const res = await storePhotoPairs([good("../../blog/x"), good(K1), good(K1)], { base: BASE, put: b.put, maxBytes: 2_000_000 });
		expect(res.stored.map((s) => s.key)).toEqual([K1]);
		expect(res.failed.map((f) => f.key)).toEqual(["../../blog/x", K1]);
		const big = await storePhotoPairs([good(K2)], { base: BASE, put: b.put, maxBytes: 10 });
		expect(big.failed[0].error).toMatch(/too large/);
	});
});
