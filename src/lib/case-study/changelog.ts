/*
 * Changelog (Behind the Build 5.3), newest first. Entries come from real, dated lines of the project log (STATUS.md), rewritten
 * for a public reader (no names, commit ids, bug numbers or internal paths); see local/behind-the-build-phase5-copy.md section 4.
 * Never add an entry that did not happen. The hub's "Last updated" is `caseStudy.updated`, which integrity.ts forces to be at least the newest entry.
 */
import type { ChangelogEntry } from "./types";

export const CHANGELOG: ChangelogEntry[] = [
	{ date: "2026-12-31", category: "Infrastructure", text: "A small update of the Cloudflare adapter went out with the same routine as before: tested on the Cloudflare runtime with cookies, compared page by page with the live site, then checked live with cookies after release, with no errors. The same release took the old image host out of the security policy, since every image now comes from the site's own media domain." },
	{ date: "2026-12-30", category: "Performance", text: "The cookie banner is now part of the page the server sends, so a first visit on a phone scores 100 again (largest paint 3.4 s down to 1.25 s), and visitors who already chose never see it flash." },
	{ date: "2026-12-29", category: "New", text: "Google Analytics and Hotjar arrived through Tag Manager, loaded only after a visitor allows statistics, with named events for the contact form and the homepage, a short visitor survey and a first A/B test on the contact section's wording." },
	{ date: "2026-12-23", category: "Infrastructure", text: "The Cloudflare adapter, Next.js and the build tools were updated. The adapter had been held back since a release that broke for logged-in visitors; this time the update was tested on the Cloudflare runtime with cookies first and checked live with cookies after release." },
	{ date: "2026-12-23", category: "Performance", text: "Nine large PNG images from the old Shopify blog were converted to WebP at the same size: 7.2 MB down to 0.76 MB, and the one that had failed to resize now resizes in about half the time." },
	{ date: "2026-12-09", category: "Performance", text: "JPG and PNG photos can be uploaded as they are: the admin panel converts them to small WebP images in the browser before upload and removes their location data, so no outside converter is needed." },
	{ date: "2026-12-02", category: "New", text: "Kwentong Sari-Sari: short stories from the former shop as paper signs, receipts and photo prints, with a photo carousel and full-screen viewer. A credited name needs a consent confirmation before it can be published, and a story can be withdrawn together with its photos." },
	{ date: "2026-12-02", category: "Performance", text: "The business pages and the coming-soon page load about 22% less CSS: the homepage stylesheet is no longer bundled into them. Every element was compared before and after with no visual change, and a test now guards the split." },
	{ date: "2026-12-01", category: "New", text: "Our story: the original sari-sari store as a commissioned illustration, with seven hotspots that open short stories, a guided tour you can pause, and every story also as plain text." },
	// Release day of the "Behind the Build" rebuild (Kay, 2026-12-01).
	{ date: "2026-12-01", category: "Content", text: "This page was rebuilt as \"Behind the Build\", with a feature directory, a skills map, this changelog and the first full walkthrough (the homepage constellation).", feature: "constellation" },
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
