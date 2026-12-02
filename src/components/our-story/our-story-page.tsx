import type { Metadata } from "next";
import Link from "next/link";
import { OUR_STORY } from "@/lib/our-story-content";
import { getKwentoHotspotLinks, type HotspotId } from "@/lib/kwento";
import { kwentoPath } from "@/lib/kwento-shared";
import { breadcrumbs, pageMetadata } from "@/lib/seo";
import { SiteShell } from "@/components/site/site-shell";
import { JsonLd } from "@/components/site/json-ld";
import { plexMono } from "@/components/constellation/fonts";
import hl from "@/components/highlights/page-theme.module.css";
import { Tindahan } from "./tindahan";
import styles from "./our-story.module.css";

const PATH = "/our-story";
const S = OUR_STORY;
/** Caramel accent, as on /tahooo. */
const accent = { "--c": "var(--caramel)", "--c-fill": "var(--caramel-fill)" } as React.CSSProperties;

export async function ourStoryMetadata(): Promise<Metadata> {
	return pageMetadata({ title: S.metaTitle, description: S.metaDescription, path: PATH, image: { url: S.image.src, alt: S.image.alt } });
}

/**
 * Our story (phase 1: Exhibit 2, the tindahan), in the homepage's theme like /tahooo.
 * Content: src/lib/our-story-content.ts. Spec: Buhay Merkado.
 * A hotspot links to a Kwentong Sari-Sari story only when a published story is linked to it in the admin (spec v3 §5.3):
 * in its dialog and in the list under the picture (the no-JS version). With no links the page looks as before, and a
 * failed query never breaks the page (an empty map). Saving a story purges /our-story (the "kwento" cache group).
 */
export async function OurStoryPage() {
	const links = await getKwentoHotspotLinks().catch((err: unknown) => {
		// Contained (the page renders without links), but logged so an outage isn't silent (Arvid m5).
		console.error("[our-story] Kwento hotspot links failed to load:", err instanceof Error ? err.message : err);
		return {} as Partial<Record<HotspotId, string>>;
	});
	const hrefs: Partial<Record<string, string>> = Object.fromEntries(Object.entries(links).flatMap(([id, slug]) => (slug ? [[id, kwentoPath(slug)]] : [])));
	return (
		<SiteShell>
			<JsonLd data={breadcrumbs([{ name: S.name, path: PATH }])} />
			<main className={`${hl.root} ${plexMono.variable}`} style={accent} aria-labelledby="our-story-title">
				<div className={`${hl.wrap} ${styles.page}`}>
					<header className={styles.head}>
						<h1 id="our-story-title">
							Our <em>story</em>
						</h1>
					</header>

					<section className={styles.panel} aria-label="The Merkado PH Sari-Sari Store">
						<p className={styles.caption}>
							<span lang="tl">{S.caption.tl}</span> <span lang="sv">{S.caption.sv}</span> {S.caption.rest}
						</p>
						<Tindahan kwento={hrefs} />
						<p className={styles.credit}>{S.credit}</p>
					</section>

					<section className={styles.list} aria-labelledby="our-story-list">
						<h2 id="our-story-list">{S.listTitle}</h2>
						<ul>
							{S.hotspots.map((h) => (
								<li key={h.id}>
									<h3>{h.title}</h3>
									<p>{h.text}</p>
									{hrefs[h.id] && (
										<p className={styles.kwento}>
											<Link href={hrefs[h.id]!}>
												Kwento about this<span className="sr-only">: {h.title}</span> →
											</Link>
										</p>
									)}
								</li>
							))}
						</ul>
					</section>
				</div>
			</main>
		</SiteShell>
	);
}
