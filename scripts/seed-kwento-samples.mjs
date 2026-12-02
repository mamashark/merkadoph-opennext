#!/usr/bin/env node
/**
 * Kwentong Sari-Sari: 4 sample DRAFT stories so the admin, preview and cards can be tried before Kay adds real ones
 * (spec v3 §0 #7d). Never published by this script. Every row is tagged "sample", its text starts with "[Sample]",
 * and the credit is empty ("a suki"). Kay edits or deletes them in Admin → Kwento.
 *
 *   node scripts/seed-kwento-samples.mjs                    # dry run (default): prints the rows, writes nothing
 *   node scripts/seed-kwento-samples.mjs --apply            # inserts them; slugs that already exist are left untouched
 *   node scripts/seed-kwento-samples.mjs --remove           # dry run of the removal
 *   node scripts/seed-kwento-samples.mjs --remove --apply   # deletes DRAFT rows tagged "sample" whose slug starts with
 *                                                           # "sample-" and title with "[Sample]" (Sig m8: a sample Kay
 *                                                           # rewrote into a real story is kept); published ones are kept
 * Running it with --apply against production needs Kay's OK (Strict rule 1).
 *
 * Needs the kwento_entries table (supabase/migrations/20261201120000_kwento_entries.sql) to be applied first.
 * Reads NEXT_PUBLIC_SUPABASE_URL from .env.local and SUPABASE_SERVICE_ROLE_KEY from .dev.vars (only with --apply).
 * Drafts need no consent fields (story_people, photo_people, consent_named are only required to publish).
 * `kind` comes from kwentoKind() in src/lib/kwento-shared.ts (the same rule as the admin; Node 22 strips the types).
 */
import fs from "node:fs";
import path from "node:path";
import { kwentoKind, wordCount } from "../src/lib/kwento-shared.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const apply = process.argv.includes("--apply");
const removing = process.argv.includes("--remove");
const TAG = "sample";

/* --------------------------------- Content -------------------------------- */
// Placeholder text, not real memories or quotes: nothing here is attributed to a real person.

const samples = [
	{
		slug: "sample-kalamansi-or-oranges",
		title: "[Sample] Kalamansi or oranges?",
		body: "[Sample] “Is this kalamansi, or very small oranges?” A one-liner card for up to 25 words.",
		language: "en",
	},
	{
		slug: "sample-smoke-at-the-bus-stop",
		title: "[Sample] Smoke at the bus stop",
		body: "[Sample] The grill smoke reached the bus stop before we did. Replace this with a real one-liner.",
		language: "en",
	},
	{
		slug: "sample-counter-note",
		title: "[Sample] A counter note",
		body:
			"[Sample] This is placeholder text for a counter note, the receipt card. A note is 26 to 150 words long. " +
			"Use it for a short scene at the counter: who came in, what they asked for, and the small mix-up or joke " +
			"that made everyone laugh. Write unsure memories as paraphrase, and confirm direct quotes with the speaker.",
		language: "en",
	},
	{
		slug: "sample-kwento-sa-tagalog",
		title: "[Sample] Kwento sa Tagalog",
		body:
			"[Sample] Halimbawa lang ito ng kwento sa Tagalog. Dito isusulat ang tunay na kwento mula sa tindahan: " +
			"sino ang dumating, ano ang hinanap nila, at ano ang nakakatawang nangyari sa may kahera. " +
			"Palitan ito ng totoong kwento bago i-publish.",
		language: "fil",
		translation:
			"[Sample] This is only an example of a story in Tagalog. The real story from the shop goes here: who came in, " +
			"what they were looking for, and what funny thing happened at the counter. Replace it with a real story before publishing.",
	},
].map((s) => ({
	translation: null,
	...s,
	kind: kwentoKind({ body: s.body, photos: [] }),
	photos: [],
	story_date: null,
	date_precision: "none",
	credit_name: null, // shown as "a suki"
	sign_off: null,
	hotspot_id: null,
	tags: [TAG],
	sort_order: 0,
	featured_home: false,
	status: "draft",
	published_at: null,
}));

const expected = ["oneliner", "oneliner", "note", "note"];
samples.forEach((s, i) => {
	if (s.kind !== expected[i]) throw new Error(`${s.slug}: expected ${expected[i]}, got ${s.kind} (${wordCount(s.body)} words)`);
	if (s.body.length > 1500 || (s.translation ?? "").length > 600) throw new Error(`${s.slug}: text over the DB limit`);
});

/* --------------------------------- Runner --------------------------------- */

if (!apply) {
	if (removing) console.log(`Dry run: would delete kwento_entries where status = draft, tags contain "${TAG}", slug like 'sample-%' and title like '[Sample]%'.`);
	else for (const s of samples) console.log(`Dry run: ${s.kind.padEnd(8)} ${String(wordCount(s.body)).padStart(3)} words  ${s.language}  ${s.slug}`);
	console.log("Nothing written. Add --apply to write (needs the migration applied and Kay's OK).");
	process.exit(0);
}

const readEnv = (file) =>
	Object.fromEntries(
		fs
			.readFileSync(path.join(root, file), "utf8")
			.split(/\r?\n/)
			.filter((l) => /^[A-Z_]+=/.test(l))
			.map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
	);
const env = { ...readEnv(".env.local"), ...readEnv(".dev.vars") };
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL (.env.local) or SUPABASE_SERVICE_ROLE_KEY (.dev.vars).");
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

if (removing) {
	const filter = `status=eq.draft&tags=cs.{${TAG}}&slug=like.sample-*&title=like.${encodeURIComponent("[Sample]*")}`;
	const res = await fetch(`${URL_}/rest/v1/kwento_entries?${filter}`, { method: "DELETE", headers: { ...headers, Prefer: "return=representation" } });
	if (!res.ok) throw new Error(`kwento_entries: ${res.status} ${await res.text()}`);
	console.log(`✓ kwento_entries: removed ${(await res.json()).length} sample drafts`);
} else {
	// ignore-duplicates: a re-run never overwrites a sample Kay has already edited.
	const res = await fetch(`${URL_}/rest/v1/kwento_entries?on_conflict=slug`, {
		method: "POST",
		headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=representation" },
		body: JSON.stringify(samples),
	});
	if (!res.ok) throw new Error(`kwento_entries: ${res.status} ${await res.text()}`);
	console.log(`✓ kwento_entries: ${(await res.json()).length} new sample drafts (existing slugs left as they are). Drafts are not public, so no cache purge is needed.`);
}
