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

/** Who is in the photos (DB check; Dana D2): consented_guardian = children, with a guardian's OK. */
export const PHOTO_PEOPLE = ["none", "consented", "consented_guardian"] as const;
export type PhotoPeople = (typeof PHOTO_PEOPLE)[number];

/**
 * Does the story identify someone (DB check, required to publish; Dana D1, Kay #11)? none = not about a particular
 * person; not_identifiable = about someone, but nobody could tell who; consented / consented_guardian = they (or a
 * guardian, for a child) agreed.
 */
export const STORY_PEOPLE = ["none", "not_identifiable", "consented", "consented_guardian"] as const;
export type StoryPeople = (typeof STORY_PEOPLE)[number];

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

/**
 * Photo credits (Kay #11 a): the house credit needs nothing; any other non-empty credit may name a person, so it needs
 * consent_named like the credit name and the sign-off. The exact rule of the DB check kwento_photo_credits_have_consent
 * (Sig O1) and the trigger kwento_consent_reset(): empty or "Merkado PH", any case, with only spaces, tabs or line
 * breaks around it, counts as unnamed.
 */
export const HOUSE_PHOTO_CREDIT = "Merkado PH";
const UNNAMED_CREDIT = /^[ \t\n\r]*(merkado ph)?[ \t\n\r]*$/i;
/** A credit that isn't a string (or null/undefined) counts as named, as in the DB check; Zod only lets strings through. */
export const isNamedPhotoCredit = (credit: unknown) => (typeof credit === "string" ? !UNNAMED_CREDIT.test(credit) : credit != null);

type ConsentFields = { credit_name: string | null; sign_off: string | null; photos: readonly Pick<KwentoPhoto, "url" | "credit">[] };

/**
 * Sig M1, mirrored from the DB trigger kwento_consent_reset() so the editor can ask again before saving: true when the
 * next version shows a name the consent wasn't given for (a different credit name or sign-off, or a new named photo
 * credit). Removing a name is not a change that needs consent.
 */
export function namedContentChanged(prev: ConsentFields, next: ConsentFields): boolean {
	if (next.credit_name !== null && next.credit_name !== prev.credit_name) return true;
	if (next.sign_off !== null && next.sign_off !== prev.sign_off) return true;
	const before = new Set(prev.photos.map((p) => p.credit.trim()));
	return next.photos.some((p) => isNamedPhotoCredit(p.credit) && !before.has(p.credit.trim()));
}

/** Sig M1: true when the next version has a photo URL the previous one didn't (photo_people must be confirmed again). */
export function photosAdded(prev: ConsentFields, next: ConsentFields): boolean {
	const before = new Set(prev.photos.map((p) => p.url));
	return next.photos.some((p) => !before.has(p.url));
}

/** The credit line as shown. */
export const creditLabel = (name: string | null | undefined) => name?.trim() || DEFAULT_CREDIT;

/** How each card is named on the wall, the story page and in the admin. */
export const KIND_LABEL: Record<KwentoKind, string> = { oneliner: "One-liner", note: "Counter note", photo: "Photo story" };
/** Wall filter chips (spec §3), in this order; "" = all stories. */
export const TYPE_FILTER_LABEL: Record<TypeFilter, string> = { "one-liners": "One-liners", notes: "Counter notes", photos: "Photo stories" };

/** Languages a story can be told in (spec m5: the original gets lang=…, the English translation lang="en"). */
export const KWENTO_LANGUAGES = [
	{ value: "en", label: "English" },
	{ value: "fil", label: "Filipino / Tagalog" },
	{ value: "ceb", label: "Cebuano (Bisaya)" },
	{ value: "sv", label: "Swedish" },
] as const;
export const kwentoLanguageLabel = (code: string) => KWENTO_LANGUAGES.find((l) => l.value === code)?.label ?? code;

/** Public path of a story. */
export const kwentoPath = (slug: string) => `/kwentong-sari-sari/${slug}`;

/**
 * /our-story links (spec v3 §5.3): the first story per hotspot, from rows already in editorial order. Ids that aren't
 * known hotspots (renamed or removed in our-story-content.ts) and empty slugs are ignored.
 */
export function firstStoryPerHotspot<Id extends string>(rows: { hotspot_id: string | null; slug: string }[], ids: readonly Id[]): Partial<Record<Id, string>> {
	const links: Partial<Record<Id, string>> = {};
	for (const { hotspot_id, slug } of rows) {
		if (hotspot_id && slug && (ids as readonly string[]).includes(hotspot_id) && !links[hotspot_id as Id]) links[hotspot_id as Id] = slug;
	}
	return links;
}
