import { test, expect } from "@playwright/test";
import { markdownUrls, mediaUrlRules } from "../../src/lib/media-urls";

/* The "no kwento photos elsewhere" rule (Sig M4) and its bypasses from the build review (Sig S1, 2026-12-02). */

const MEDIA = "https://media.example.se";
const SUPA = "https://abc.supabase.co";
const { isKwentoMediaUrl, isSharedMediaUrl, toMediaUrl } = mediaUrlRules(MEDIA, SUPA);
const ID = "0b7c6a1e-2f3d-4c5b-8a9e-1d2c3b4a5f60";
const PHOTO = `${ID}/9f8e7d6c-5b4a-4321-8fed-cba987654321.webp`;
const isKwentoInMarkdown = (md: string) => markdownUrls(md).some(isKwentoMediaUrl);

test("ordinary media URLs stay allowed and are normalised", () => {
	expect(isSharedMediaUrl(`${MEDIA}/blog/a.webp`)).toBe(true);
	expect(isSharedMediaUrl(`${SUPA}/storage/v1/object/public/blog/a.webp`)).toBe(true);
	expect(toMediaUrl(new URL(`${SUPA}/storage/v1/object/public/blog/a.webp`))).toBe(`${MEDIA}/blog/a.webp`);
	expect(isKwentoMediaUrl(`${MEDIA}/blog/kwento-night.webp`)).toBe(false);
	expect(isKwentoMediaUrl(`https://elsewhere.example/kwento/${PHOTO}`)).toBe(false);
});

test("the R2 kwento URL is refused", () => {
	expect(isKwentoMediaUrl(`${MEDIA}/kwento/${PHOTO}`)).toBe(true);
	expect(isSharedMediaUrl(`${MEDIA}/kwento/${PHOTO}`)).toBe(false);
	expect(isSharedMediaUrl(`${MEDIA}/KWENTO/${PHOTO}`)).toBe(false);
});

test("S1.1: the legacy Supabase form of a kwento URL is refused (toMediaUrl would turn it into the R2 one)", () => {
	const legacy = `${SUPA}/storage/v1/object/public/kwento/${PHOTO}`;
	expect(toMediaUrl(new URL(legacy))).toBe(`${MEDIA}/kwento/${PHOTO}`);
	expect(isKwentoMediaUrl(legacy)).toBe(true);
	expect(isSharedMediaUrl(legacy)).toBe(false);
});

test("S1.2: http, upper-case and trailing-dot hosts are the same host", () => {
	for (const u of [`http://media.example.se/kwento/${PHOTO}`, `https://MEDIA.example.se/kwento/${PHOTO}`, `https://media.example.se./kwento/${PHOTO}`, `http://media.example.se.:80/kwento/${PHOTO}`, `//media.example.se/kwento/${PHOTO}`, `https://media.example.se/%6bwento/${PHOTO}`, `https://media.example.se//kwento/${PHOTO}`])
		expect(isKwentoMediaUrl(u), u).toBe(true);
	expect(isKwentoMediaUrl(`http://abc.supabase.co./storage/v1/object/public/kwento/${PHOTO}`)).toBe(true);
});

test("S1.3: kwento URLs in Markdown images and links are found, escaped or not", () => {
	expect(isKwentoInMarkdown(`Hello ![a](${MEDIA}/kwento/${PHOTO}) there`)).toBe(true);
	expect(isKwentoInMarkdown(`[see](http://media.example.se./kwento/${PHOTO} "title")`)).toBe(true);
	expect(isKwentoInMarkdown(`![a][ref]\n\n[ref]: ${SUPA}/storage/v1/object/public/kwento/${PHOTO}`)).toBe(true);
	expect(isKwentoInMarkdown(`<https://media.example.se/kwento/${PHOTO}>`)).toBe(true);
	expect(isKwentoInMarkdown(`![a](https:\\/\\/media.example.se\\/kwento/${PHOTO})`)).toBe(true);
	expect(isKwentoInMarkdown(`![a](https://media.example.se/&#107;wento/${PHOTO})`)).toBe(true);
	expect(isKwentoInMarkdown(`![a](https:&sol;&sol;media.example.se&sol;kwento/${PHOTO})`)).toBe(true);
	expect(isKwentoInMarkdown(`![a](${MEDIA}/blog/a.webp) and [our stories](/kwentong-sari-sari/lola) and kwento talk`)).toBe(false);
});

test("R1: scheme shorthands that a base URL would read as relative paths are refused", () => {
	for (const u of [`https:media.example.se/kwento/${PHOTO}`, `https:/media.example.se/kwento/${PHOTO}`, `https:\\media.example.se\\kwento\\${PHOTO}`, `http:media.example.se./kwento/${PHOTO}`])
		expect(isKwentoMediaUrl(u), u).toBe(true);
	expect(isKwentoMediaUrl(`https:elsewhere.example/kwento/${PHOTO}`)).toBe(false);
	expect(isKwentoInMarkdown(`![a](https:media.example.se/kwento/${PHOTO})`)).toBe(true);
	expect(isKwentoInMarkdown(`![a](https:\\media.example.se\\kwento\\${PHOTO})`)).toBe(true);
});
