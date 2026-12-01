/*
 * Changelog (Behind the Build 5.3), newest first. Entries come from real, dated lines of the project log (STATUS.md), rewritten
 * for a public reader (no names, commit ids, bug numbers or internal paths); see local/behind-the-build-phase5-copy.md section 4.
 * Never add an entry that did not happen. The hub's "Last updated" is `caseStudy.updated`, which integrity.ts forces to be at least the newest entry.
 */
import type { ChangelogEntry } from "./types";

export const CHANGELOG: ChangelogEntry[] = [
	// Release day of the phase 5 rebuild. The date is a placeholder (the day this was written); the marker keeps the e2e [CONFIRM] gate red until Kay sets the real release date here and in `caseStudy.updated`.
	{ date: "2026-12-01", category: "Content", text: "[CONFIRM: release date] This page was rebuilt as \"Behind the Build\", with a feature directory, a skills map, this changelog and the first full walkthrough (the homepage constellation).", feature: "constellation" },
	{ date: "2026-11-27", category: "Infrastructure", text: "Images and videos now load from Cloudflare R2 on their own media address. All 483 files were copied and no old links remain." },
	{ date: "2026-11-26", category: "New", text: "Merkado PH went live. The coming-soon page was removed after a check of the key pages, the sitemap and the redirects." },
	{ date: "2026-11-26", category: "New", text: "Press & Media: a press archive with filters by year, type and outlet, and a page for each item." },
	{ date: "2026-11-26", category: "New", text: "Bulletin Board: Embassy notices with their official source links, and partner offers, on one board." },
	{ date: "2026-11-26", category: "Content", text: "The first version of this case study went online." },
	{ date: "2026-11-25", category: "UI/UX", text: "One design for every page: cream in light mode, night-sky navy in dark mode, a colour for each section." },
	{ date: "2026-11-25", category: "New", text: "Blog photo layouts (two layouts and a photo row), video, and a publish check for image alt text." },
	{ date: "2026-11-25", category: "New", text: "Blog stories and Community Impact entries link to each other." },
	{ date: "2026-11-25", category: "Accessibility", text: "An automated browser test suite with accessibility checks (WCAG 2.2 AA, light and dark) now runs on every change." },
	{ date: "2026-11-24", category: "Content", text: "51 permanent redirects added from the old Shopify addresses, so old links and search results keep working." },
	{ date: "2026-11-21", category: "Infrastructure", text: "A firewall rule at the edge turns away vulnerability scanners, and www addresses redirect to merkadoph.se." },
	{ date: "2026-11-19", category: "New", text: "The homepage Highlights became seven: Blogs, Events, Community Impact, Bygg, Digital, Tahooo and the Bulletin Board." },
	{ date: "2026-11-16", category: "New", text: "The interactive constellation became the homepage.", feature: "constellation" },
];

/** Unique per entry (the page key; integrity.ts rejects duplicates). */
export const changelogKey = (c: ChangelogEntry) => `${c.date}-${c.text.slice(0, 24)}`;
