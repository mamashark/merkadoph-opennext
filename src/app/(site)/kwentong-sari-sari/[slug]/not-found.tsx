import Link from "next/link";
import { EmptyNotice } from "@/components/site/content-card";
import s from "@/components/kwento/kwento.module.css";

/** An unknown slug, or a story that was withdrawn (RLS hides it at once). */
export default function KwentoNotFound() {
	return (
		<main className={`${s.accent} mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24`}>
			<EmptyNotice title="That story isn’t here." description="It may have been taken down, or the link may be mistyped." />
			<p className="mt-6 text-center text-sm">
				<Link href="/kwentong-sari-sari" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-accent">
					Browse all stories
				</Link>
			</p>
		</main>
	);
}
