import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { MEDIA_URL, SUPABASE_URL } from "@/lib/env";
import { mediaUrlRules } from "@/lib/media-urls";

/** Kwento story photos are never shown or linked from other content (Sig M4/S1); the save actions refuse them too. */
const { isKwentoMediaUrl } = mediaUrlRules(MEDIA_URL, SUPABASE_URL);

const isImageOnly = (node: { children?: Array<{ type: string; tagName?: string; value?: string }> } | undefined) =>
	!!node?.children?.length &&
	node.children.every((c) => (c.type === "element" && c.tagName === "img") || (c.type === "text" && !c.value?.trim()));

type HNode = { type: string; tagName?: string; children?: HNode[] };
/** Any image inside, however deep (an image can sit in **bold** or a link, which still makes a <figure> inside the <p>). */
const hasImage = (node: HNode | undefined): boolean => !!node?.children?.some((c) => (c.type === "element" && c.tagName === "img") || hasImage(c));

const components: Components = {
	// An image becomes a <figure>, which can't sit inside a <p> (hydration error, B24). An image on its own line:
	// unwrap the <p>. An image mixed with text: use a <div> (the blog's spacing rule is on > * + *, so it looks the same).
	p({ node, children }) {
		if (isImageOnly(node)) return <>{children}</>;
		if (hasImage(node)) return <div>{children}</div>;
		return <p>{children}</p>;
	},
	img({ src, alt }) {
		if (typeof src !== "string" || !src || isKwentoMediaUrl(src)) return null;
		return (
			<figure>
				{/* eslint-disable-next-line @next/next/no-img-element -- dimensions of content images are unknown */}
				<img src={src} alt={alt ?? ""} loading="lazy" decoding="async" />
				{alt && <figcaption>{alt}</figcaption>}
			</figure>
		);
	},
	a({ href, children }) {
		if (typeof href === "string" && isKwentoMediaUrl(href)) return <>{children}</>;
		const external = typeof href === "string" && /^https?:\/\//.test(href);
		return (
			<a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
				{children}
			</a>
		);
	},
	// Wide tables scroll inside this box on phones. It can take keyboard focus (WCAG 2.1.1) and is named for
	// screen readers; the table itself keeps its table semantics.
	table({ children }) {
		return (
			<div className="table-scroll" role="region" aria-label="Table (scrolls sideways on small screens)" tabIndex={0}>
				<table>{children}</table>
			</div>
		);
	},
	// Reserve <h1> for the post title.
	h1({ children }) {
		return <h2>{children}</h2>;
	},
};

/** Renders post Markdown. Raw HTML is not allowed, so content can't inject scripts. */
export function Markdown({ content }: { content: string }) {
	return (
		<div className="prose-blog">
			<ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
				{content}
			</ReactMarkdown>
		</div>
	);
}
