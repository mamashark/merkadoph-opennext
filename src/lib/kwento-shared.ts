/**
 * Kwentong Sari-Sari: types and rules shared by the server and the admin form (no server imports, so the admin's live
 * word counter and card preview use the same function as the save action; Arvid M2).
 * Data model: supabase/migrations/20261201120000_kwento_entries.sql. Data layer: src/lib/kwento.ts.
 */

export const KWENTO_KINDS = ["oneliner", "note", "photo"] as const;
export type KwentoKind = (typeof KWENTO_KINDS)[number];

export const KWENTO_STATUSES = ["draft", "published", "archived"] as const;
export type KwentoStatus = (typeof KWENTO_STATUSES)[number];

export const DATE_PRECISIONS = ["day", "month", "year", "none"] as const;
export type DatePrecision = (typeof DATE_PRECISIONS)[number];

export const PHOTO_PEOPLE = ["none", "consented"] as const;
export type PhotoPeople = (typeof PHOTO_PEOPLE)[number];

/** Spec §2: ≤ 25 words = one-liner (karatula), 26–150 = note (resibo). Over 150 belongs on the blog. */
export const ONELINER_MAX_WORDS = 25;
export const BODY_MAX_WORDS = 150;
/** DB limits (keep in sync with the migration). */
export const BODY_MAX_CHARS = 1500;
export const TRANSLATION_MAX_CHARS = 600;
export const MAX_PHOTOS = 20;
export const NOTES_MAX_CHARS = 1000;
/** Wall page size (spec §3). */
export const KWENTO_PER_PAGE = 24;
/** The credit shown when no name is given (Kay #3). */
export const DEFAULT_CREDIT = "a suki";

/** Public ?type= values on the wall → stored kind. Unknown values are ignored by the page. */
export const TYPE_FILTERS = { "one-liners": "oneliner", notes: "note", photos: "photo" } as const satisfies Record<string, KwentoKind>;
export type TypeFilter = keyof typeof TYPE_FILTERS;
export const isTypeFilter = (v: string): v is TypeFilter => Object.hasOwn(TYPE_FILTERS, v);

/** One photo of a photo story: a 1200px slide and a 480px thumbnail, both WebP under kwento/<entry id>/ in R2. */
export type KwentoPhoto = {
	url: string;
	thumb_url: string;
	alt: string;
	caption: string;
	credit: string;
	width: number;
	height: number;
};

/**
 * Words as people count them: whitespace-separated tokens that contain a letter or a digit, so a lone "—" or "…"
 * doesn't count, while "nag-text", "'yung" and "50kr" each count once.
 */
export function wordCount(text: string): number {
	let n = 0;
	for (const token of text.trim().split(/\s+/)) if (/[\p{L}\p{N}]/u.test(token)) n++;
	return n;
}

/** The card a story gets (spec §2). The only place this rule lives: save action, admin preview and counter use it. */
export function kwentoKind({ body, photos }: { body: string; photos: readonly unknown[] }): KwentoKind {
	if (photos.length > 0) return "photo";
	return wordCount(body) <= ONELINER_MAX_WORDS ? "oneliner" : "note";
}

/** The credit line as shown. */
export const creditLabel = (name: string | null | undefined) => name?.trim() || DEFAULT_CREDIT;
