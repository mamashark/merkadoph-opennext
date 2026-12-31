/*
 * Public case study at /case-study ("How this site was built"), for developers, collaborators and employers.
 * Text only: the page (src/app/(site)/case-study/page.tsx) renders it. Update it with each release that ships a notable
 * feature or solves a challenge worth telling (CLAUDE.local.md), and bump `updated`.
 *
 * Rules for this file (Kay, 2026-11-25):
 * - Facts only, from STATUS.md, commits and measured results. Never claim something works if it's unverified.
 * - Public: no secrets, IDs, keys, internal paths, org number or personal data, and no security details that help an
 *   attacker (exact limits, rule expressions, admin routes beyond "/admin").
 * - The AI-assisted workflow gets one accurate sentence (`process`), with no details of the team, rules or playbook.
 */

import type { Challenge, Decision, Fact, Feature } from "./case-study/types";

export type { Challenge, Decision, Fact, Feature };

export const caseStudy = {
	/** ISO date of the last content update, shown on the page. */
	/** ISO date the page was first published (structured data). */
	published: "2026-11-25",
	updated: "2026-12-31",
	title: "Behind the Build: how merkadoph.se was made",
	description:
		"Behind the Build: the features, decisions, problems solved and skills behind merkadoph.se, a community site on Next.js, Cloudflare and Supabase.",
	intro:
		"Merkado PH started as a Filipino grocery shop and community hub in Gothenburg. When the groceries moved to a partner store, the business needed a new home for everything else: community events, stories, a record of its community work and three smaller business lines. Kay designed and built this site to replace the old Shopify store. This is the behind-the-scenes: what the site does, why each piece was chosen, what went wrong and how it was fixed.",
	directoryIntro:
		"Every part of the site, grouped by what it is for. A feature with a walkthrough opens on its own page with screenshots and how it works; the others are listed here with their status.",
	/** Contact block. LinkedIn is read from Admin → SEO (social links) by the page, never typed here. No CV link (Kay, 2026-12-01). */
	cta: {
		heading: "Want to talk about the site or work with me?",
		body: "I designed and built merkadoph.se. If something here is useful for your project, or you are hiring, I would be glad to hear from you.",
		email: "hello@merkadoph.se",
	},

	facts: [
		{ label: "Role", value: "Designed & built by KLA" },
		{ label: "Timeline", value: "Oct 2026 – live 26 Nov 2026" },
		{ label: "Stack", value: "Next.js 16 · Cloudflare · Supabase" },
		{ label: "Hosting", value: "About $5 a month (Cloudflare Workers Paid)" },
	] satisfies Fact[],

	goals: [
		{ title: "Own the content", body: "A custom admin where the business can publish stories, events, offers and community projects without a developer." },
		{ title: "Keep the search traffic", body: "Old Shopify addresses move across with permanent redirects, so rankings and shared links keep working." },
		{ title: "Fast, accessible, in light and dark", body: "Targets: Lighthouse 100, WCAG 2.2 AA, both colour modes, and every screen from 320px phones up." },
		{ title: "Cheap and calm to run", body: "No servers to maintain, near-free hosting, backups and monitoring, and an approval step before anything goes live." },
	] satisfies Feature[],

	architecture: [
		{ title: "Edge", body: "Cloudflare DNS and CDN, with a firewall rule that turns away vulnerability scanners before the app runs." },
		{ title: "App", body: "Next.js 16 (App Router, Server Components) running as a Cloudflare Worker through the OpenNext adapter." },
		{ title: "Cache", body: "Pages are rendered once and stored at the edge; saving content purges only the affected group, instantly." },
		{ title: "Data", body: "Supabase Postgres with Row Level Security on every table, Supabase Auth with two-step login for admins. Images and videos are served from Cloudflare R2." },
		{ title: "Delivery", body: "GitHub Actions for type checks, a security audit, a full build and end-to-end tests on every push. Production deploys only from a release branch." },
	] satisfies Feature[],

	decisions: [
		{
			id: "cloudflare-over-vercel",
			area: "Hosting",
			title: "Next.js on Cloudflare Workers instead of Vercel",
			why: "Cloudflare was cheaper at this size, already ran the domain's DNS, and includes storage, a small database, rate limiting and scheduled jobs on the same platform.",
			tradeoff: "The adapter needs more setup by hand, and Workers have strict per-request CPU limits. That limit later caused the biggest production issue (see the challenges).",
		},
		{
			id: "custom-admin",
			area: "Content",
			title: "A custom admin instead of a headless CMS",
			why: "The content is specific: events in Swedish time, community projects grouped by year, tags shared across every type. A hosted CMS would add a vendor and a monthly bill.",
			tradeoff: "More code to build and maintain, in exchange for no lock-in and an editor that fits how the business works.",
		},
		{
			id: "cache-and-purge",
			area: "Performance",
			title: "Cache everything, purge precisely",
			why: "Pages are rendered once and served from the edge. Each save purges only its content type, and a small scheduled job publishes or retires timed posts, offers and events on schedule.",
			tradeoff: "Caching adds moving parts, so every content type has a clear purge path, and the admin can clear any group by hand.",
		},
		{
			id: "defence-in-depth",
			area: "Security",
			title: "Defence in depth",
			why: "No single layer is trusted: the admin is checked again on the server for every page and action, the database refuses unpublished or private rows to the public, every input is validated, and forms and log-in are rate limited.",
			tradeoff: "The strictest Content Security Policy would make every page render per request and switch off the cache. Kay chose a slightly looser policy, locked down everywhere else, and documented why.",
		},
		{
			id: "live-behind-a-gate",
			area: "Release",
			title: "Live on the real domain, behind a gate",
			why: "The site was deployed to merkadoph.se early but showed visitors a coming-soon page until launch on 26 November 2026, so testing could happen on the real platform. Pages behind the gate were hidden from search engines.",
			tradeoff: "Going live was one deliberate switch instead of something that happens whenever code is saved.",
		},
		{
			id: "consent-first-analytics",
			area: "Privacy",
			title: "Google Analytics and Hotjar, loaded only after consent",
			why: "At launch the site used only cookieless counts, with no banner. To improve the site with data, it now also needs conversion events, a funnel for the contact form, an A/B test, session recordings and a short visitor survey. These come through Google Tag Manager, but Tag Manager isn't loaded at all until a visitor clicks \"Allow statistics\": nothing is sent to Google or Hotjar before that choice, and saying no is just as easy. The site sends its own named events (form started, message sent, form error, a story opened), and spam never counts as a message. Withdrawing consent deletes the stored cookies. Hotjar recordings hide everything typed into forms.",
			tradeoff: "Analytics and recordings only cover visitors who say yes. The cookieless counts stay, so total traffic is still known. After Allow, the tags cost about two points of mobile performance; visitors who decline pay nothing.",
		},
		{
			id: "webp-in-browser",
			area: "Performance",
			title: "Photos converted to WebP in the browser on upload",
			why: "The media library only stores small WebP images, so every page stays light, but that meant converting each photo on another website before uploading it. The browser can do the conversion itself: the admin panel now takes a normal JPG or PNG photo, resizes it and saves it as WebP before it is sent, and removes its location data on the way.",
			tradeoff: "No new package and nothing extra running on the server, and the server still refuses any image that isn't a real WebP. The cost: Safari can't make WebP files this way, so photos that need converting are uploaded from Chrome or Edge, and Safari asks you to convert the photo first.",
		},
	] satisfies Decision[],

	challenges: [
		{
			id: "error-1102",
			area: "Production",
			title: "Visitors getting a Cloudflare error page",
			problem: "Some requests failed with Cloudflare's \"Error 1102\", clustered around a site crawl and busy editing sessions.",
			cause: "The metrics showed every failure was the CPU time limit. Rendering a page on an uncached request took 44–58 ms, and the free plan allows 10 ms.",
			fix: "Moved to the paid Workers plan ($5 a month) and cut useless load at the edge.",
			result: "No CPU-limit errors since the upgrade so far, and it stays monitored. The lesson: read the metrics before guessing. It looked like a code bug but was a platform limit.",
		},
		{
			id: "every-push-live",
			area: "Release control",
			title: "Every push was going live",
			problem: "A new production version appeared that nobody had approved.",
			cause: "The hosting was set to deploy every push to the main branch automatically.",
			fix: "Production now deploys only from a separate release branch, which moves forward only after review and approval.",
			result: "Saving work and publishing it are now two separate steps.",
		},
		{
			id: "scanners",
			area: "Security",
			title: "Scanners probing the site",
			problem: "Bots requested paths like /.env and /wp-login.php, and each one woke the app to render a full 404 page.",
			fix: "A firewall rule turns them away before the app runs. Before switching it on, it was tested against the site's real paths (none blocked) and known scanner paths (all blocked).",
			result: "Less wasted work per day, and real visitors unaffected.",
		},
		{
			id: "mobile-lighthouse",
			area: "Performance",
			title: "Mobile Lighthouse from 90 towards 100",
			problem: "Desktop scored 100, but mobile Performance was 90, with the largest paint at about 3.6 s on a simulated slow phone.",
			cause: "The browser downloaded eight preloaded fonts, render-blocking CSS and JavaScript before it could paint the hero text, and laid out the whole long page up front.",
			fix: "Preloaded only the fonts the first screen uses, and let the browser skip rendering sections until they're near the screen. One change at a time, each measured as the median of three runs. Inlining all CSS was tried and dropped: the page grew with no gain.",
			result: "Mobile 97 on the homepage at the time (production build, light mode); a later hero redesign brought it to 92, which is the next performance task. Skipping off-screen sections broke in-page links and the Back button at first; both were caught in review and fixed before release.",
		},
		{
			id: "hidden-labels",
			area: "Accessibility",
			title: "Labels hidden behind photos",
			problem: "On the homepage sky, some section names were partly covered by photos, and the hero title could sit on top of a cluster.",
			cause: "Not the colour (15:1 contrast). SVG paints in document order, so later photos covered earlier labels, and moving the labels would have broken the keyboard order.",
			fix: "Labels are drawn in their own top layer that follows every movement, and the hero title of the time got a keep-out area (the title has since moved out of the sky).",
			result: "Checked on 44 random layouts in both modes: no label, photo or star inside the title, and labels still clickable.",
		},
		{
			id: "shopify-migration",
			area: "Migration",
			title: "Moving years of content off Shopify",
			problem: "Blog posts, images and event write-ups had to move without breaking a single old link.",
			fix: "Import scripts brought posts in as drafts for review and copied their images, then moved event write-ups into the new Community Impact section in one batch, each with a permanent redirect.",
			result: "Old addresses lead to the new pages, and nothing was published without a review.",
		},
		{
			id: "shop-moved-out",
			area: "Business change",
			title: "The shop moved out mid-project",
			problem: "A full shop (products, cart, checkout, payments, accounts) was already built when the groceries moved to a partner store.",
			fix: "Instead of deleting working code, one switch turns the shop off everywhere: its pages and endpoints return 404 and its actions refuse to run. The legal pages were rewritten for a site without a shop.",
			result: "The feature is safely unreachable, and can return if the business needs it.",
		},
		{
			id: "dependency-update",
			area: "Testing",
			title: "A small dependency update that broke the homepage",
			problem: "A routine update of libraries within their allowed versions passed lint, type checks and the build, but several end-to-end browser tests on the homepage graph started failing.",
			cause: "The same tests passed on the unchanged code, so the update was to blame. Comparing the old and new lockfiles narrowed it to a few packages, and rolling back the graph library (d3) by one patch release fixed every test. The new release marks itself as free of side effects, so the bundler could drop its animation module, which only registers itself when it is loaded; the graph code never imported it directly.",
			fix: "One explicit import of that module, so the bundler always keeps it, and the library back on its normal version range. The previously failing tests all pass.",
			result: "Caught before anything went live, and fixed at the cause instead of by holding the library back.",
		},
		{
			id: "cookie-only-release",
			area: "Release process",
			title: "A release that only broke for logged-in visitors",
			problem: "Right after a release, every request that carried a cookie crashed with a Cloudflare error, including the admin. Requests without cookies worked, so the automated tests and the health checks after the deploy were all green.",
			cause: "A small update of the Cloudflare adapter pulled in a new version of its shared core, whose request handling crashed on the cookie header. The tests ran the site on Node, not on Cloudflare's own runtime, and the checks after the deploy never sent a cookie.",
			fix: "The live site was rolled back to the previous version the same evening. The adapter was then pinned to the last working version, checked on the Cloudflare runtime with and without cookies, and released again.",
			result: "Down for logged-in visitors for about ten minutes. Every dependency update is now run on the Cloudflare runtime and requested with a cookie before release, and the checks after each deploy send cookies too. Since then the adapter has been updated twice the same way (23 and 31 December 2026): tested on the Cloudflare runtime with cookies, then checked live with cookies right after release, with no errors.",
		},
		{
			id: "launch-day",
			area: "Launch",
			title: "Launch day: two small details",
			problem: "The last update before launch failed every accessibility test, although the same tests had passed an hour earlier. Then the launch build finished and the site still showed the coming-soon page.",
			cause: "The tests read the live content, and a phone number and an email had just been added to the footer: two small links stacked under the 24px minimum tap size. The launch switch is read when the site is built and must say exactly \"true\"; it had been saved as \"True\".",
			fix: "The footer links got a minimum tap size in the code, so any content passes, and the switch was corrected before rebuilding.",
			result: "Live on 26 November 2026. Right after launch, every public page and every sitemap address loaded, nothing blocked search engines, and Lighthouse Best Practices measured 100.",
		},
		{
			id: "r2-bandwidth",
			area: "Platform limits",
			title: "The free database plan ran out of bandwidth",
			problem: "The day after launch, the database host warned that the free plan's monthly bandwidth was used up more than twice over, and that the site's data would stop loading within three days. The database itself was tiny.",
			cause: "The logs showed almost all of it was images. The image optimiser fetched the original photo again for each size it made, and local development did the same, about 1.8 GB a day. A long cache lifetime didn't help, because cached downloads still count towards that plan's bandwidth.",
			fix: "The media library was moved to Cloudflare R2, which has no download fees, with every file's path kept so the links only needed a new prefix. The files were copied and checked first, the code was reviewed and released, and then one script updated the stored links, with a backup taken and every page's \"last updated\" date left as it was.",
			result: "Image downloads from the database host fell from about 1.8 GB a day to almost nothing within the hour, with no downtime and no broken images.",
		},
		{
			id: "oversized-pngs",
			area: "Performance",
			title: "One failed image, and nine oversized PNGs behind it",
			problem: "A month after upgrading the hosting plan, the error analytics were checked. The CPU-limit errors had stopped completely, but there were three short bursts of other errors. The logs for the latest one showed a single image request that timed out while being resized.",
			cause: "It was a 2 MB PNG from the old Shopify blog. New uploads are converted to WebP in the browser, but images imported before that feature never were. A search of all stored content found nine such PNGs, linked 17 times from blog posts, events and Community Impact entries.",
			fix: "The nine images were converted to WebP at their original size, and each was compared with its original before uploading. Then the affected entries were backed up, the change was checked with a dry run and the links were rewritten, leaving every entry's \"last updated\" date as it was. The originals are still stored, so the change can be undone.",
			result: "The nine images went from 7.2 MB to 0.76 MB. The one that failed now resizes to 191 KB in 0.8 seconds, down from 750 KB in 1.5 seconds. One lesson on the way: checking that a new file address was free made the CDN cache the \"not found\" answer for hours, so the files went up under addresses that had never been requested.",
		},
		{
			id: "empty-tag-container",
			area: "Analytics",
			title: "Tag Manager loaded, but no data arrived",
			problem: "After the analytics release, the live site behaved correctly: nothing loaded before consent, and Tag Manager loaded after it. But no analytics hits or recordings followed, and there were no errors.",
			cause: "The container file the site actually received was downloaded and searched: it held neither the analytics nor the Hotjar ID. The version that had been published was the empty first one, created before the tags were added.",
			fix: "Published the version with the tags. The site's code didn't change.",
			result: "Checked on the live site with a fresh browser: no requests before consent, and after it the analytics hit, the recording and the visitor survey, with no security-policy errors. The lesson: check what is actually served, not what the editor shows.",
		},
		{
			id: "banner-largest-paint",
			area: "Performance",
			title: "The cookie banner slowed the first view on phones",
			problem: "The analytics release was measured on the live site in every consent state. Visitors who declined scored the same as before, but a first visit with the banner scored 92 on the mobile homepage: the largest paint went from 1.4 to 3.4 seconds, and the largest element was the banner's text.",
			cause: "The banner only appeared after the page's JavaScript had loaded, because only the browser knows whether a choice was saved. On a phone its text is the biggest block on screen, so its late arrival became the largest paint.",
			fix: "The banner is now part of the page the server sends, and a tiny script hides it before anything is drawn for visitors who already chose, the same trick sites use to avoid a dark-mode flash. The first version still failed in two of three runs, because the banner sat at the end of the page and waited for the JavaScript; moving it to the top of the page fixed that.",
			result: "Live: the first visit scores 100 again, with the largest paint at 1.25 seconds, and returning visitors never see the banner, not even for a frame. The lesson: measure every state a visitor can be in, and measure again after the fix.",
		},
		{
			id: "ws-advisory",
			area: "Security",
			title: "A new security advisory blocked every pull request",
			problem: "A text-only change failed CI. The type checks, unit tests, build and all end-to-end tests passed; only the production dependency audit failed, although it had passed the day before.",
			cause: "Two denial-of-service advisories had just been published for ws, a WebSocket library used by Cloudflare's local simulator. Even the newest Cloudflare tooling pinned the vulnerable version, so no upgrade could fix it.",
			fix: "The project's existing npm override for ws was raised to the patched release, changing one lockfile entry. It was then run on the Cloudflare runtime, with and without cookies, before release.",
			result: "The audit passes again and the site behaved the same on all 20 checked routes. The library only runs on the developer's machine, never in the live site, which is why the waiting text change could go out first. The smaller warnings left in the build tools were cleared the same day, after checking that the Cloudflare adapter uses nothing the newer versions removed, so the dependency scan now reports no known vulnerabilities.",
		},
	] satisfies Challenge[],

	results: [
		{ label: "Lighthouse, desktop homepage", value: "100 / 100 / 100 / 100" },
		{ label: "Lighthouse, mobile homepage (live site)", value: "90 performance, 100 accessibility" },
		{ label: "Automated end-to-end tests", value: "165, run in CI on pushes to main and on pull requests" },
		{ label: "Database tables with Row Level Security", value: "All 30" },
		{ label: "Accessibility checks (axe, WCAG 2.2 AA)", value: "0 violations on 14 page types, light and dark" },
		{ label: "Codebase", value: "About 27,000 lines of TypeScript" },
	] satisfies Fact[],

	next: [
		"Mobile performance to 100: the live site measured 75–90 on mobile after launch. Faster image loading on the list pages ships with this update; next come a faster first paint for the homepage's big title, a lighter stylesheet for public pages and a smaller JavaScript bundle.",
		"A full test pass on real phones and with screen readers. Most phone testing so far is emulated.",
		"Captions for videos with speech.",
		"Read the first A/B test once it has enough visitors (several thousand views per version).",
	],

	process:
		"Built with AI-assisted development: Kay set the direction and the design, made every product and technical decision, and reviewed and approved every change before it went live.",
};
