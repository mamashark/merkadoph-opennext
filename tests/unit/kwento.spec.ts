import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { firstStoryPerHotspot, kwentoKind, wordCount, isNamedPhotoCredit, namedContentChanged, photosAdded, creditLabel, type KwentoPhoto } from "../../src/lib/kwento-shared";
import { fitLongestSide, nextQuality, PHOTO_MESSAGES, shapeProblem, sniffImage, thumbSizeOf, webpHasMetadata, webpInfo } from "../../src/lib/kwento-photos";
import { formatPartialDate } from "../../src/lib/datetime";

/* Kwentong Sari-Sari pure rules (spec v3 §2, §6.3; Sig O1/M1). No network, no database, no browser. */

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
const photo = (over: Partial<KwentoPhoto> = {}): KwentoPhoto => ({ url: "u1", thumb_url: "t1", alt: "", caption: "", credit: "", width: 1200, height: 900, ...over });

test.describe("wordCount", () => {
	test("counts tokens with a letter or digit", () => {
		expect(wordCount("")).toBe(0);
		expect(wordCount("   \n\t ")).toBe(0);
		expect(wordCount("Ate, may calamansi pa ba?")).toBe(5);
		expect(wordCount("nag-text 'yung 50kr")).toBe(3);
	});
	test("ignores lone punctuation and dashes", () => {
		expect(wordCount("Tack — salamat … thank you")).toBe(4);
		expect(wordCount("“ ” - – —")).toBe(0);
	});
	test("handles accents, ñ and multiple spaces", () => {
		expect(wordCount("Niño  kumain   ng\nbibingka")).toBe(4);
	});
});

test.describe("kwentoKind", () => {
	test("photos make a Polaroid whatever the length", () => {
		expect(kwentoKind({ body: "", photos: [photo()] })).toBe("photo");
		expect(kwentoKind({ body: words(100), photos: [photo()] })).toBe("photo");
	});
	test("≤ 25 words is a karatula, 26+ a resibo", () => {
		expect(kwentoKind({ body: words(1), photos: [] })).toBe("oneliner");
		expect(kwentoKind({ body: words(25), photos: [] })).toBe("oneliner");
		expect(kwentoKind({ body: words(26), photos: [] })).toBe("note");
		expect(kwentoKind({ body: words(150), photos: [] })).toBe("note");
	});
	test("an empty text story is a one-liner (the publish rule asks for a body)", () => {
		expect(kwentoKind({ body: "", photos: [] })).toBe("oneliner");
	});
});

test.describe("isNamedPhotoCredit (same rule as the DB check, Sig O1)", () => {
	test("empty and the house credit are unnamed, any case and spacing", () => {
		for (const c of ["", "   ", "Merkado PH", "merkado ph", " MERKADO PH ", "\tMerkado PH\n", "\r\nmerkado ph"]) expect(isNamedPhotoCredit(c), JSON.stringify(c)).toBe(false);
	});
	test("anything else may name a person", () => {
		for (const c of ["Ana", "Merkado PH & Ana", "Merkado  PH", "Merkado-PH", " Merkado PH"]) expect(isNamedPhotoCredit(c), JSON.stringify(c)).toBe(true);
	});
	test("non-strings count as named, null/undefined as unnamed", () => {
		expect(isNamedPhotoCredit({ n: "Ana" })).toBe(true);
		expect(isNamedPhotoCredit(["Ana"])).toBe(true);
		expect(isNamedPhotoCredit(42)).toBe(true);
		expect(isNamedPhotoCredit(null)).toBe(false);
		expect(isNamedPhotoCredit(undefined)).toBe(false);
	});
});

test.describe("consent follows the content (Sig M1)", () => {
	const base = { credit_name: "Ana", sign_off: null, photos: [photo({ credit: "Merkado PH" })] };
	test("a new credit name, sign-off or named photo credit needs consent again", () => {
		expect(namedContentChanged(base, { ...base, credit_name: "Ben" })).toBe(true);
		expect(namedContentChanged(base, { ...base, sign_off: "Tita Lorna" })).toBe(true);
		expect(namedContentChanged(base, { ...base, photos: [photo({ credit: "Carlo" })] })).toBe(true);
	});
	test("removing a name, or the same names, is not a change", () => {
		expect(namedContentChanged(base, base)).toBe(false);
		expect(namedContentChanged(base, { ...base, credit_name: null })).toBe(false);
		expect(namedContentChanged(base, { ...base, photos: [photo({ credit: "merkado ph" })] })).toBe(false);
	});
	test("a new photo URL needs photo_people again; reordering or removing doesn't", () => {
		const two = { ...base, photos: [photo({ url: "a" }), photo({ url: "b" })] };
		expect(photosAdded(two, { ...two, photos: [photo({ url: "b" }), photo({ url: "a" })] })).toBe(false);
		expect(photosAdded(two, { ...two, photos: [photo({ url: "a" })] })).toBe(false);
		expect(photosAdded(two, { ...two, photos: [...two.photos, photo({ url: "c" })] })).toBe(true);
	});
	test("the default credit", () => {
		expect(creditLabel(null)).toBe("a suki");
		expect(creditLabel("  ")).toBe("a suki");
		expect(creditLabel(" Ana ")).toBe("Ana");
	});
});

test.describe("resize sizing (longest side, Kay 2026-12-02)", () => {
	test("landscape, portrait and square", () => {
		expect(fitLongestSide(4032, 3024, 1200)).toEqual({ width: 1200, height: 900 });
		expect(fitLongestSide(4032, 3024, 480)).toEqual({ width: 480, height: 360 });
		expect(fitLongestSide(1080, 1920, 1200)).toEqual({ width: 675, height: 1200 }); // 9:16 iPhone: 1200 tall, not wide
		expect(fitLongestSide(1080, 1920, 480)).toEqual({ width: 270, height: 480 });
		expect(fitLongestSide(3000, 3000, 1200)).toEqual({ width: 1200, height: 1200 });
	});
	test("never enlarges a small photo", () => {
		expect(fitLongestSide(800, 600, 1200)).toEqual({ width: 800, height: 600 });
		expect(fitLongestSide(1, 1, 480)).toEqual({ width: 1, height: 1 });
	});
	test("the thumbnail width stored for the srcSet", () => {
		expect(thumbSizeOf({ width: 1200, height: 900 })).toEqual({ width: 480, height: 360 });
		expect(thumbSizeOf({ width: 675, height: 1200 })).toEqual({ width: 270, height: 480 });
		expect(thumbSizeOf({ width: 300, height: 200 })).toEqual({ width: 300, height: 200 });
	});
	test("quality steps 0.8 → 0.7 → 0.6 while over budget", () => {
		expect(nextQuality(0.8, 200_000, 150 * 1024)).toBe(0.7);
		expect(nextQuality(0.7, 200_000, 150 * 1024)).toBe(0.6);
		expect(nextQuality(0.6, 200_000, 150 * 1024)).toBeNull(); // keep the last one
		expect(nextQuality(0.8, 100_000, 150 * 1024)).toBeNull(); // within budget
	});
});

test.describe("shape rule 2:1 … 1:2", () => {
	test("accepts every common shape, including the limits", () => {
		for (const [w, h] of [
			[4, 3],
			[3, 2],
			[1, 1],
			[4, 5],
			[9, 16],
			[2, 1],
			[1, 2],
			[4000, 1999],
			[1999, 4000],
		])
			expect(shapeProblem(w, h), `${w}×${h}`).toBeNull();
	});
	test("refuses panoramas and long screenshots with Kay's message", () => {
		expect(shapeProblem(3, 1)).toBe(PHOTO_MESSAGES.shape);
		expect(shapeProblem(1170, 2532 * 2)).toBe(PHOTO_MESSAGES.shape);
		expect(shapeProblem(2100, 1000)).toBe(PHOTO_MESSAGES.shape);
		expect(PHOTO_MESSAGES.shape).toBe("Crop this photo to between 2:1 wide and 1:2 tall first.");
	});
	test("a zero size can't be checked", () => {
		expect(shapeProblem(0, 100)).toBe(PHOTO_MESSAGES.decode);
	});
});

test.describe("file bytes", () => {
	const bytes = (...parts: Array<string | number[]>) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
	const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
	function webp(chunks: Array<[string, number[]]>) {
		const body = chunks.flatMap(([id, data]) => [...[...id].map((c) => c.charCodeAt(0)), ...u32(data.length), ...data, ...(data.length & 1 ? [0] : [])]);
		return bytes("RIFF", u32(4 + body.length), "WEBP", body);
	}
	const vp8 = (w: number, h: number) => [0, 0, 0, 0x9d, 0x01, 0x2a, w & 255, (w >> 8) & 0x3f, h & 255, (h >> 8) & 0x3f];

	test("sniffImage from the first bytes", () => {
		expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe1]))).toBe("jpeg");
		expect(sniffImage(bytes([0x89], "PNG", [13, 10, 26, 10]))).toBe("png");
		expect(sniffImage(webp([["VP8 ", vp8(10, 10)]]))).toBe("webp");
		expect(sniffImage(bytes([0, 0, 0, 24], "ftypheic", [0, 0, 0, 0]))).toBe("heic");
		expect(sniffImage(bytes("GIF89a......"))).toBe("other");
	});
	test("webpInfo reads lossy, extended and lossless sizes", () => {
		expect(webpInfo(webp([["VP8 ", vp8(1200, 900)]]))).toEqual({ chunks: ["VP8"], width: 1200, height: 900 });
		const vp8x = [0x10, 0, 0, 0, ...[675 - 1, 0, 0].map((_, i) => ((675 - 1) >> (8 * i)) & 255), ...[0, 0, 0].map((_, i) => ((1200 - 1) >> (8 * i)) & 255)];
		const info = webpInfo(webp([["VP8X", vp8x], ["ALPH", [0]], ["VP8 ", vp8(675, 1200)]]));
		expect(info).toEqual({ chunks: ["VP8X", "ALPH", "VP8"], width: 675, height: 1200 });
		const bits = (480 - 1) | ((360 - 1) << 14);
		expect(webpInfo(webp([["VP8L", [0x2f, ...u32(bits)]]]))?.width).toBe(480);
		expect(webpInfo(webp([["VP8L", [0x2f, ...u32(bits)]]]))?.height).toBe(360);
	});
	test("webpInfo spots EXIF / XMP and refuses broken files", () => {
		expect(webpHasMetadata(webpInfo(webp([["VP8X", [8, 0, 0, 0, 9, 0, 0, 9, 0, 0]], ["VP8 ", vp8(10, 10)], ["EXIF", [1, 2, 3]]]))!)).toBe(true);
		expect(webpHasMetadata(webpInfo(webp([["VP8X", [4, 0, 0, 0, 9, 0, 0, 9, 0, 0]], ["VP8 ", vp8(10, 10)], ["XMP ", [1, 2]]]))!)).toBe(true);
		expect(webpHasMetadata(webpInfo(webp([["VP8 ", vp8(10, 10)]]))!)).toBe(false);
		expect(webpInfo(bytes("RIFF", u32(100), "WEBP", "VP8 ", u32(500), [0, 0, 0]))).toBeNull(); // chunk longer than the file
		expect(webpInfo(bytes([0xff, 0xd8, 0xff]))).toBeNull();
	});
	test("webpInfo on a real WebP in the repo", () => {
		const real = new Uint8Array(readFileSync("public/case-study/constellation--entry-open--desktop-dark.webp"));
		const info = webpInfo(real);
		expect(info).not.toBeNull();
		expect([info!.width, info!.height]).toEqual([1440, 900]);
		expect(webpHasMetadata(info!)).toBe(false);
	});
});

test.describe("formatPartialDate (story dates)", () => {
	test("day, month, year and none", () => {
		expect(formatPartialDate("2024-03-12", "day")).toBe("12 Mar 2024");
		expect(formatPartialDate("2024-03-01", "month")).toBe("Mar 2024");
		expect(formatPartialDate("2024-01-01", "year")).toBe("2024");
		expect(formatPartialDate(null, "none", "Undated")).toBe("Undated");
		expect(formatPartialDate("2024-03-12", "none", "Undated")).toBe("Undated");
	});
	test("never shifts a day across time zones", () => {
		expect(formatPartialDate("2024-12-31", "day")).toBe("31 Dec 2024");
		expect(formatPartialDate("2025-01-01", "year")).toBe("2025");
	});
});

test.describe("firstStoryPerHotspot (/our-story links)", () => {
	const ids = ["pedro", "kay", "candy-jars"] as const;
	test("no linked stories: no links (the page looks as before)", () => {
		expect(firstStoryPerHotspot([], ids)).toEqual({});
		expect(firstStoryPerHotspot([{ hotspot_id: null, slug: "a" }], ids)).toEqual({});
	});
	test("the first story in editorial order wins per hotspot", () => {
		const rows = [
			{ hotspot_id: "kay", slug: "first" },
			{ hotspot_id: "pedro", slug: "p1" },
			{ hotspot_id: "kay", slug: "second" },
		];
		expect(firstStoryPerHotspot(rows, ids)).toEqual({ kay: "first", pedro: "p1" });
	});
	test("unknown hotspot ids and empty slugs are ignored", () => {
		const rows = [
			{ hotspot_id: "removed-spot", slug: "x" },
			{ hotspot_id: "candy-jars", slug: "" },
			{ hotspot_id: "candy-jars", slug: "jars" },
		];
		expect(firstStoryPerHotspot(rows, ids)).toEqual({ "candy-jars": "jars" });
	});
});
