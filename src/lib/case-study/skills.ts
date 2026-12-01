/*
 * Skills map (Behind the Build 5.2). The rule is in code, not just data: `renderedSkills()` returns a skill only when at least
 * one feature WITH A PAGE lists it, so a claim always links to a page that proves it. A skill whose proof has no page yet is
 * not rendered (it appears automatically when a walkthrough is added). Claims are Sol's (local/behind-the-build-phase5-copy.md).
 * `accessibility` is the constellation half only until the "testing" feature has a page: do not add the test-suite half before.
 */
import { caseStudyPages } from "./features";
import { SKILL_IDS, type ShowcaseFeature, type SkillId } from "./types";

export const SKILLS: Record<SkillId, { heading: string; claim: string }> = {
	frontend: { heading: "Front-end and creative development", claim: "I built an interactive homepage with a force-directed layout, and it still works with a keyboard and a screen reader." },
	"state-url": { heading: "State and URL design", claim: "Every view of the homepage is a link: the open Highlight and entry live in the address, so sharing and Back work." },
	"design-systems": { heading: "UI/UX and design systems", claim: "One token-based look for every page, in light and dark, with measured contrast." },
	accessibility: { heading: "Accessibility", claim: "The sky is usable by keyboard and screen reader and respects reduced motion." },
	"full-stack": { heading: "Full-stack development", claim: "A custom admin with server actions, Supabase and row-level security instead of a headless CMS." },
	"content-architecture": { heading: "Content architecture", claim: "Four kinds of content (stories, events, community work, bulletin) that link to each other, with one place to publish each." },
	seo: { heading: "SEO", claim: "Server-rendered metadata, a sitemap and RSS, and 51 permanent redirects that carried the old Shopify addresses across." },
	"performance-edge": { heading: "Performance and the edge", claim: "I fixed real mobile performance problems on the homepage and measured the result, on pages cached at the edge." },
	"cloud-devops": { heading: "Cloud and DevOps", claim: "Cloudflare Workers, a release branch that is the only way to production, caching with precise purges and CI on every change." },
	security: { heading: "Security", claim: "Row-level security on every table, two-step admin login, security headers and a firewall rule at the edge, described at a public-safe level." },
	migration: { heading: "Migration", claim: "I moved the old Shopify content over with redirects, and later moved 483 media files to R2 with no old URLs left." },
};

export type RenderedSkill = { id: SkillId; heading: string; claim: string; proof: ShowcaseFeature[] };

/** Skills with at least one linked feature page, in SKILL_IDS order. */
export function renderedSkills(): RenderedSkill[] {
	const pages = caseStudyPages();
	return SKILL_IDS.flatMap((id) => {
		const proof = pages.filter((f) => f.skills.includes(id));
		return proof.length ? [{ id, ...SKILLS[id], proof }] : [];
	});
}
