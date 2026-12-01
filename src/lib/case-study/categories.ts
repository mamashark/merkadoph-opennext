/* Directory groups (Behind the Build 5.1): labels and one-line intros by category id, in display order. Text: Sol, 2026-12-01. */
import type { Category, ShowcaseStatus } from "./types";

export const CATEGORIES: Record<Category, { label: string; intro: string }> = {
	experience: { label: "The experience", intro: "How the site feels to use." },
	design: { label: "Design", intro: "One look, both colour modes." },
	content: { label: "Content", intro: "The stories, events and records the site is for." },
	admin: { label: "Admin", intro: "How the business publishes without a developer." },
	discovery: { label: "Discovery", intro: "How people and search engines find things." },
	platform: { label: "Platform", intro: "Caching, delivery, security and hosting." },
	quality: { label: "Quality", intro: "How the site is kept working." },
};

export const STATUS_LABEL: Record<ShowcaseStatus, string> = { live: "Live", "in-progress": "In progress", planned: "Planned", experimental: "Experimental" };
