"use client";

import Link from "next/link";
import { RotateCw } from "lucide-react";
import s from "@/components/kwento/kwento.module.css";

/**
 * A story page whose data couldn't be read (a database or network error, Quinn Q1): a neutral "couldn't load" state,
 * not the "isn't here" text of not-found.tsx, since the story may well exist. The page logs the error; no details here.
 */
export default function KwentoStoryError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
	return (
		<main className={`${s.accent} mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 sm:py-24`}>
			<h1 className="font-display text-3xl font-bold tracking-tight text-site-ink sm:text-4xl">This story couldn&apos;t load right now.</h1>
			<p className="mt-3 text-lg text-site-ink-2">Please try again in a moment.</p>
			{error.digest && <p className="mt-2 font-mono text-xs text-site-muted">Reference: {error.digest}</p>}
			<div className="mt-8 flex flex-wrap justify-center gap-3">
				<button
					type="button"
					onClick={retry}
					className="inline-flex min-h-11 items-center gap-2 border border-site-ink bg-site-ink px-5 font-label text-xs font-medium tracking-[0.1em] text-site-bg uppercase transition-colors hover:bg-transparent hover:text-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					<RotateCw className="h-4 w-4" aria-hidden /> Try again
				</button>
				<Link
					href="/kwentong-sari-sari"
					className="inline-flex min-h-11 items-center border border-site-line-2 px-5 font-label text-xs font-medium tracking-[0.1em] text-site-ink uppercase transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					Browse all stories
				</Link>
			</div>
		</main>
	);
}
