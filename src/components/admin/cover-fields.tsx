"use client";

import { useState } from "react";
import { MediaField } from "@/components/media/media-field";
import { hintClass, inputClass, labelClass } from "@/lib/ui";

/**
 * Cover image picker plus its alt text, for every content form's CoverCard. Warns while a cover is chosen but its
 * alt text is empty (WCAG 1.1.1; the B71 audit found covers saved without one). A warning only: saving still works,
 * and the Bulletin save action keeps blocking publish without alt text.
 */
export function CoverFields({ url, alt, label }: { url?: string | null; alt?: string | null; label: string }) {
	const [hasImage, setHasImage] = useState(!!url);
	const [altText, setAltText] = useState(alt ?? "");
	const missing = hasImage && !altText.trim();

	return (
		<>
			<MediaField name="cover_image_url" defaultValue={url} label={label} onChange={(next) => setHasImage(!!next)} />
			<div>
				<label htmlFor="cover_image_alt" className={labelClass}>
					Alt text
				</label>
				<input
					id="cover_image_alt"
					name="cover_image_alt"
					maxLength={200}
					value={altText}
					onChange={(e) => setAltText(e.target.value)}
					aria-describedby={missing ? "cover_image_alt-hint cover_image_alt-warning" : "cover_image_alt-hint"}
					className={inputClass}
				/>
				<p id="cover_image_alt-hint" className={hintClass}>
					Describe the image. Also used for social sharing previews.
				</p>
				<p
					id="cover_image_alt-warning"
					role="status"
					className={
						missing
							? "mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
							: "sr-only"
					}
				>
					{missing && (
						<>
							<span className="font-semibold">This image has no alt text.</span> Screen readers skip it, and sharing previews have no description. Write what it shows.
						</>
					)}
				</p>
			</div>
		</>
	);
}
