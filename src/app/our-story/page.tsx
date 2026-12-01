import { OurStoryPage, ourStoryMetadata } from "@/components/our-story/our-story-page";

// Static content (src/lib/our-story-content.ts), served from the cache and refreshed once a day like the other pages.
export const revalidate = 86400;

export const generateMetadata = ourStoryMetadata;

export default function Page() {
	return <OurStoryPage />;
}
