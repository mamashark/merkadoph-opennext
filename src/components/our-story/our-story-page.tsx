import type { Metadata } from "next";
import { OUR_STORY } from "@/lib/our-story-content";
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
 */
export function OurStoryPage() {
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
						<Tindahan />
						<p className={styles.credit}>{S.credit}</p>
					</section>

					<section className={styles.list} aria-labelledby="our-story-list">
						<h2 id="our-story-list">{S.listTitle}</h2>
						<ul>
							{S.hotspots.map((h) => (
								<li key={h.id}>
									<h3>{h.title}</h3>
									<p>{h.text}</p>
								</li>
							))}
						</ul>
					</section>
				</div>
			</main>
		</SiteShell>
	);
}
