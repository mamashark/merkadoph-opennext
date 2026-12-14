import { notFound } from "next/navigation";
import { SHOW_BUSINESSES } from "@/lib/businesses";
import { DigitalPage, digitalMetadata } from "@/components/site/digital-page";

// Static content (src/lib/digital-content.ts), served from the cache and refreshed once a day like the other pages.
export const revalidate = 86400;

export async function generateMetadata() {
	if (!SHOW_BUSINESSES) notFound();
	return digitalMetadata();
}

export default function Page() {
	// Hidden for now: see SHOW_BUSINESSES in src/lib/businesses.ts.
	if (!SHOW_BUSINESSES) notFound();
	return <DigitalPage />;
}
