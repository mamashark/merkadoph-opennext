/**
 * Photos in Markdown body text that have no description (WCAG 1.1.1). `![](url)` renders as `alt=""`, which screen
 * readers skip and axe treats as decorative, so neither CI nor the a11y tests catch it. The admin editor warns instead.
 * Pure module (no DOM or server imports) so the unit tests can run it.
 */

/** Code spans and fenced code blocks show their text literally, so an image written inside them is not a photo. */
const withoutCode = (markdown: string) => markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?(?:^\1[^\n]*$|(?![\s\S]))/gm, "").replace(/`[^`\n]*`/g, "");

/** Inline `![alt](url "title")` / `![alt](<url>)` and reference-style `![alt][ref]` images. */
const IMAGE = /!\[([^\]]*)\](?:\(\s*(?:<([^>]*)>|([^\s)]*))[^)]*\)|\[([^\]]*)\])/g;

/** A short, readable name for the image: its file name, or the reference label. */
const label = (target: string) => {
	const file = target.split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? target;
	try {
		return decodeURIComponent(file) || "image";
	} catch {
		return file || "image";
	}
};

/** The names of the photos whose description is empty or only spaces, in the order they appear. */
export function undescribedImages(markdown: string): string[] {
	return [...withoutCode(markdown).matchAll(IMAGE)].filter((m) => !m[1].trim()).map((m) => label(m[2] ?? m[3] ?? m[4] ?? ""));
}
