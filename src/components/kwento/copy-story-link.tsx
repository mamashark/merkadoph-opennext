"use client";

import { useState } from "react";
import { cn } from "@/lib/ui";

/**
 * A tiny client island on the story page: copies the story's link, or shows it to copy by hand when the clipboard
 * isn't available. Its own module (Arvid m1), so text stories don't download the carousel and viewer code. Removed
 * without JavaScript (`.js-only` in globals.css, Quinn Q3): the button would do nothing.
 */
export function CopyStoryLink({ url, className }: { url: string; className?: string }) {
	const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
	return (
		<div className={cn("js-only", className)}>
			<button
				type="button"
				onClick={async () => {
					try {
						if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
						await navigator.clipboard.writeText(url);
						setState("copied");
					} catch {
						setState("manual");
					}
				}}
				className="inline-flex min-h-11 items-center justify-center border border-site-ink bg-site-ink px-4 font-label text-sm text-site-bg transition-colors hover:bg-transparent hover:text-site-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			>
				{state === "copied" ? "Link copied ✓" : "Copy story link"}
			</button>
			<p className="sr-only" aria-live="polite">
				{state === "copied" ? "Story link copied" : ""}
			</p>
			{state === "manual" && (
				<label className="mt-3 block text-sm text-site-ink-2">
					Copy this link:
					<input
						readOnly
						value={url}
						onFocus={(e) => e.currentTarget.select()}
						autoFocus
						className="mt-1 block min-h-11 w-full border border-site-line-2 bg-site-surface px-3 font-label text-xs text-site-ink focus-visible:outline-2 focus-visible:outline-accent"
					/>
				</label>
			)}
		</div>
	);
}
