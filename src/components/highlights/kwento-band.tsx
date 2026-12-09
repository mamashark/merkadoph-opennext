import { getImageProps } from "next/image";
import Link from "next/link";
import { DEFAULT_CREDIT, KIND_LABEL, kwentoPath } from "@/lib/kwento-shared";
import type { KwentoCard } from "@/lib/kwento";
import { thumbSizeOf } from "@/lib/kwento-photos";
import { formatPartialDate } from "@/lib/datetime";
import styles from "./highlights.module.css";
import k from "./kwento-band.module.css";

const COVER_SIZES = "(min-width: 768px) min(470px, 45vw), 92vw";

/**
 * Kwentong Sari-Sari on the homepage (spec v3 §3, mock-up §4): a server-rendered band with one text story (karatula
 * or resibo) and one photo story (cover only, lazy), then "Browse all stories →". No client JS and not a constellation
 * hub. It renders nothing when no story is published. Own small CSS module with the homepage tokens; it doesn't
 * import the wall's card CSS (kwento.module.css uses the site tokens).
 */
export function KwentoBand({ text, photo }: { text: KwentoCard | null; photo: KwentoCard | null }) {
	if (!text && !photo) return null;
	return (
		<section className={`${styles.world} ${k.band}`} id="kwento" aria-labelledby="kwento-title">
			<div className={styles.wrap}>
				<p className={`${styles.kicker} ${styles.mono}`}>Kwentong Sari-Sari</p>
				<h2 id="kwento-title" className={k.title}>
					Stories from the counter
				</h2>
				<ul className={k.grid} aria-label="Stories">
					{text && <li>{text.kind === "oneliner" ? <Karatula story={text} /> : <Resibo story={text} />}</li>}
					{photo && (
						<li>
							<Polaroid story={photo} />
						</li>
					)}
				</ul>
				<Link href="/kwentong-sari-sari" className={styles.btn}>
					Browse all stories →
				</Link>
			</div>
		</section>
	);
}

const dateOf = (s: KwentoCard) => formatPartialDate(s.story_date, s.date_precision);
const creditOf = (s: KwentoCard) => `By ${s.credit_name?.trim() || DEFAULT_CREDIT}`;

/** A one-liner: kraft sign with tape; the heading (sr-only title) is the link and covers the card. */
function Karatula({ story }: { story: KwentoCard }) {
	return (
		<article className={`${k.paper} ${k.kraft}`}>
			<span className={k.tape} aria-hidden="true" />
			<h3 className={k.hit}>
				<Link href={kwentoPath(story.slug)} className={k.link}>
					<span className="sr-only">{story.title}</span>
				</Link>
			</h3>
			<q lang={story.language} className={k.sign}>
				{story.body}
			</q>
			<span className={`${k.by} ${styles.mono}`}>
				<span>{creditOf(story)}</span>
				{dateOf(story) && <span>{dateOf(story)}</span>}
			</span>
			<span className="sr-only">{KIND_LABEL.oneliner}</span>
		</article>
	);
}

/** A counter note: a receipt with its title as the link. */
function Resibo({ story }: { story: KwentoCard }) {
	return (
		<article className={k.paper}>
			<span className={`${k.meta} ${styles.mono}`}>
				<span>{KIND_LABEL.note}</span>
				{dateOf(story) && <span>{dateOf(story)}</span>}
			</span>
			<h3>
				<Link href={kwentoPath(story.slug)} className={k.link}>
					{story.title}
				</Link>
			</h3>
			<p lang={story.language} className={k.body}>
				{story.body}
			</p>
			<span className={`${k.by} ${styles.mono}`}>{creditOf(story)}</span>
		</article>
	);
}

/** A photo story: the cover only (thumbnail + slide in srcSet, lazy, never priority; spec §5.4) and the title. */
function Polaroid({ story }: { story: KwentoCard }) {
	const c = story.cover;
	const many = story.photo_count > 1;
	let img: React.ReactNode = null;
	if (c) {
		const t = thumbSizeOf(c);
		const { props } = getImageProps({ src: c.thumb_url, alt: c.alt, width: t.width, height: t.height, unoptimized: true, loading: "lazy" });
		// eslint-disable-next-line @next/next/no-img-element -- getImageProps + a srcSet of the two stored sizes (spec §5.4), served unoptimized
		img = <img {...props} alt={c.alt} srcSet={`${c.thumb_url} ${t.width}w, ${c.url} ${c.width}w`} sizes={COVER_SIZES} />;
	}
	return (
		<article className={`${k.paper} ${k.polaroid}`}>
			{many && <span className={k.tape} aria-hidden="true" />}
			<span className={`${k.photo}${c ? "" : ` ${styles.weave}`}`} aria-hidden={c ? undefined : "true"}>
				{img}
				{many && (
					<span className={`${k.badge} ${styles.mono}`} aria-hidden="true">
						{story.photo_count} photos
					</span>
				)}
			</span>
			<h3>
				<Link href={kwentoPath(story.slug)} className={k.link}>
					{story.title}
				</Link>
			</h3>
			<span className="sr-only">
				{KIND_LABEL.photo}, {story.photo_count} {story.photo_count === 1 ? "photo" : "photos"}
			</span>
		</article>
	);
}
