"use client";

import dynamic from "next/dynamic";

/**
 * The story carousel as its own chunk (Arvid m1). A Server Component can't code-split a Client Component it imports
 * (node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md), so this client wrapper does: the carousel is still
 * rendered on the server (its first slide is in the HTML), but its code, with the photo viewer, only downloads on
 * stories that have photos. Text stories load just the Copy story link island.
 */
export const StoryCarousel = dynamic(() => import("./story-carousel").then((m) => m.StoryCarousel));
