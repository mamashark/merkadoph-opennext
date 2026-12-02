/*
 * Directory-only cards: features that are listed on the hub but have no page yet (a feature has a page iff it has a walkthrough).
 * Text from local/behind-the-build-phase5-copy.md (Sol, 2026-12-01), written from the inventory and checked against the code.
 * No screenshots exist for these, so they are typographic cards (no placeholder art). `updated` is the launch date of the
 * site (launch date 2026-11-26), not a content edit date or the feature's own ship date; it is not rendered. Set the real date when a card gets a page. `business-pages` and `r2-media` are not cards (Kay, 2026-12-01).
 * Adding a walkthrough to one of these gives it a page; its `skills` then start to count in the skills map.
 */
import type { ShowcaseFeature } from "../types";

const LAUNCH = "2026-11-26";

const card = (f: Omit<ShowcaseFeature, "status" | "updated"> & { updated?: string }): ShowcaseFeature => ({ status: "live", updated: LAUNCH, ...f });

export const DIRECTORY_FEATURES: ShowcaseFeature[] = [
	card({
		slug: "kwentong-sari-sari",
		title: "Kwentong Sari-Sari: stories from the shop",
		summary: "Short stories as paper signs, receipts and photo prints. Photos are made smaller in the browser, which also removes location data, and the database refuses to publish a credited name without a consent confirmation.",
		category: "content",
		skills: ["full-stack", "content-architecture", "security"],
		updated: "2026-12-02",
	}),
	card({
		slug: "our-story",
		title: "Our story: the illustrated store",
		summary: "A commissioned illustration of the original store with seven hotspots that open short stories in native dialogs, a guided tour with a pause button and no motion when asked for less, and every story as plain text so it works without JavaScript.",
		category: "experience",
		skills: ["frontend", "accessibility"],
		updated: "2026-12-01",
	}),
	card({
		slug: "design-system",
		title: "One design system, two modes",
		summary: "One set of colour tokens for every page: cream in light mode, night-sky navy in dark mode, a colour per section, with contrast measured in both modes.",
		category: "design",
		skills: ["design-systems"],
	}),
	card({
		slug: "blog-layouts",
		title: "Magazine blog layouts",
		summary: "Two layouts, a photo row and video for blog posts, and a publish check that asks for alt text and a caption on every image.",
		category: "content",
		skills: ["content-architecture"],
	}),
	card({
		slug: "impact",
		title: "Community Impact timeline",
		summary: "A yearly record of the community's work, grouped by year, linked both ways with the related blog story.",
		category: "content",
		skills: ["content-architecture", "migration"],
	}),
	card({
		slug: "events",
		title: "Events",
		summary: "Upcoming events, falling back to the most recent past ones, with times shown in Swedish time and a scheduled refresh when an event ends.",
		category: "content",
		skills: ["content-architecture"],
	}),
	card({
		slug: "bulletin-press",
		title: "Bulletin Board and Press & Media",
		summary: "Embassy notices with their official source links, partner offers, and a press archive for media.",
		category: "content",
		skills: ["content-architecture"],
	}),
	card({
		slug: "admin",
		title: "A custom admin",
		summary: "One admin for blogs, events, community work, services, offers, the bulletin, media, tags, SEO and cache, built for the business instead of a headless CMS.",
		category: "admin",
		skills: ["full-stack", "security"],
	}),
	card({
		slug: "services-search",
		title: "Services, search and filters without JavaScript",
		summary: "Services pages, site search, and list filters that are plain links, so they work with scripts off.",
		category: "discovery",
		skills: [],
	}),
	card({
		slug: "seo",
		title: "SEO, redirects, sitemap and RSS",
		summary: "Server-rendered metadata, a sitemap, a blog RSS feed, and permanent redirects from the old Shopify addresses.",
		category: "discovery",
		skills: ["seo", "migration"],
	}),
	card({
		slug: "edge-cache",
		title: "Edge cache and precise purges",
		summary: "Pages are rendered once and stored at the edge; saving content clears only the affected group, and a scheduled job brings timed items live or retires them on time.",
		category: "platform",
		skills: ["cloud-devops"],
	}),
	card({
		slug: "release-security",
		title: "Release pipeline, proxy and security headers",
		summary: "Deploys only from a release branch, a request proxy in front of the app, security headers and two-step admin login.",
		category: "platform",
		skills: ["cloud-devops", "security"],
	}),
	card({
		slug: "testing",
		title: "Automated tests and accessibility checks",
		summary: "A browser test suite with automated WCAG 2.2 AA checks in light and dark runs on every push to main and every pull request.",
		category: "quality",
		skills: [],
	}),
];
