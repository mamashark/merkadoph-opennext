import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/content-card";
import { LABEL, Marked, Row, Section } from "@/components/case-study/parts";
import { ShotFigure } from "@/components/case-study/shot-figure";
import { JsonLd } from "@/components/site/json-ld";
import { caseStudy as cs } from "@/lib/case-study-content";
import { CATEGORIES, STATUS_LABEL } from "@/lib/case-study/categories";
import { CHANGELOG, changelogKey } from "@/lib/case-study/changelog";
import { caseStudyPages, FEATURES } from "@/lib/case-study/features";
import { renderedSkills, SKILLS } from "@/lib/case-study/skills";
import { CATEGORY_IDS } from "@/lib/case-study/types";
import { formatDate } from "@/lib/datetime";
import { SITE_URL } from "@/lib/env";
import { absoluteUrl, breadcrumbs, pageMetadata } from "@/lib/seo";
import { getSeoSettings, socialLinks } from "@/lib/site-settings";

/*
 * /case-study: how this site was built, for developers, collaborators and employers (Kay, 2026-11-25).
 * Linked from the footer credit. All text is in src/lib/case-study-content.ts; this file is layout only.
 * Reads only cached site settings (the LinkedIn link), no cookies, headers or searchParams. Cached for a day and refreshed by an Admin → SEO save or
 * Admin → Cache → "Site settings & legal" (both revalidate the root layout).
 */
export const revalidate = 86400; // CACHE_TTL

const PATH = "/case-study";

export function generateMetadata(): Promise<Metadata> {
	return pageMetadata({ title: cs.title, description: cs.description, path: PATH, type: "article", modifiedTime: cs.updated });
}

const SECTIONS = [
	{ id: "goals", label: "Goals" },
	{ id: "directory", label: "Features" },
	{ id: "how-it-works", label: "How it works" },
	{ id: "decisions", label: "Decisions" },
	{ id: "challenges", label: "Challenges" },
	{ id: "skills", label: "Skills" },
	{ id: "results", label: "Results" },
	{ id: "changelog", label: "Changelog" },
	{ id: "next", label: "What's next" },
	{ id: "contact", label: "Contact" },
] as const;

const LINK = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const CHIP = `inline-flex min-h-10 items-center border border-site-line-2 px-3.5 font-label text-xs font-medium tracking-[0.1em] text-site-ink-2 uppercase transition-colors hover:border-accent hover:text-accent ${LINK}`;

export default async function CaseStudyPage() {
	// LinkedIn comes from Admin → SEO (the same social links as the footer and sameAs); empty = no LinkedIn link. Cached like the shell reads it.
	const linkedin = socialLinks(await getSeoSettings()).find((l) => l.network === "linkedin")?.url;
	// One value everywhere (metadata, JSON-LD, visible date): integrity.ts guarantees cs.updated is not older than any changelog, feature or result date.
	const updated = cs.updated;
	const skills = renderedSkills();
	const changelog = [...CHANGELOG].sort((a, b) => b.date.localeCompare(a.date));
	// Same approach as the feature pages: the first desktop light capture is the Article image.
	const heroShot = caseStudyPages()
		.flatMap((f) => f.walkthrough?.flatMap((w) => w.shots) ?? [])
		.find((s) => s.viewport === "desktop" && s.mode === "light");
	return (
		<main className="cs-hub accent-case-study mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
			<JsonLd
				data={[
					{
						"@context": "https://schema.org",
						"@type": "Article",
						headline: cs.title,
						description: cs.description,
						url: absoluteUrl(PATH),
						datePublished: cs.published,
						dateModified: updated,
						mainEntityOfPage: absoluteUrl(PATH),
						...(heroShot && { image: absoluteUrl(`/case-study/${heroShot.file}`) }),
						author: { "@type": "Person", name: "KLA" },
					},
					breadcrumbs([{ name: "Case study", path: PATH }]),
				]}
			/>

			<PageIntro eyebrow="Case study" title={cs.title} description={cs.intro}>
				<p className="mt-4 font-label text-xs tracking-wide text-site-muted">
					Last updated <time dateTime={updated}>{formatDate(updated)}</time> · the site is still in progress
				</p>
			</PageIntro>

			<dl className="grid grid-cols-2 border-t border-l border-site-line lg:grid-cols-4">
				{cs.facts.map((f) => (
					<div key={f.label} className="min-w-0 border-r border-b border-site-line bg-site-surface px-4 py-4 sm:px-5">
						<dt className={`${LABEL} text-site-muted`}>{f.label}</dt>
						<dd className="mt-1.5 font-display text-lg leading-snug font-bold text-site-ink">
							<Marked text={f.value} />
						</dd>
					</div>
				))}
			</dl>

			<nav aria-label="On this page" className="cs-noprint mt-10">
				<ul className="flex flex-wrap gap-2">
					{SECTIONS.map((s) => (
						<li key={s.id}>
							<a href={`#${s.id}`} className={CHIP}>
								{s.label}
							</a>
						</li>
					))}
				</ul>
			</nav>

			<p className="cs-noprint mt-6 text-site-ink-2">
				Feature walkthroughs:{" "}
				{caseStudyPages().map((f) => (
					<Link key={f.slug} href={`/case-study/${f.slug}`} className="inline-flex min-h-11 items-center font-medium text-site-ink underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
						{f.title}
					</Link>
				))}
			</p>

			<div className="mt-14 space-y-16 sm:space-y-20">
				<Section id="goals" n={1} title="Why it was rebuilt">
					<ul className="grid gap-6 sm:grid-cols-2">
						{cs.goals.map((g) => (
							<li key={g.title} className="border-t-2 border-site-ink pt-3">
								<h3 className="font-display text-lg font-bold text-site-ink">{g.title}</h3>
								<p className="mt-1 text-site-ink-2">{g.body}</p>
							</li>
						))}
					</ul>
				</Section>

				<Section id="directory" n={2} title="What it does" intro={cs.directoryIntro}>
					<nav aria-label="Feature categories" className="cs-noprint mb-8">
						<ul className="flex flex-wrap gap-2">
							{CATEGORY_IDS.filter((c) => FEATURES.some((f) => f.category === c)).map((c) => (
								<li key={c}>
									<a href={`#cat-${c}`} className={CHIP}>
										{CATEGORIES[c].label}
									</a>
								</li>
							))}
						</ul>
					</nav>
					<div className="space-y-10">
						{CATEGORY_IDS.map((c) => {
							const items = FEATURES.filter((f) => f.category === c);
							if (!items.length) return null;
							return (
								<div key={c} id={`cat-${c}`} role="group" aria-labelledby={`cat-${c}-h`} className="scroll-mt-24">
									<h3 id={`cat-${c}-h`} className="font-display text-xl font-bold text-site-ink">
										{CATEGORIES[c].label}
									</h3>
									<p className="mt-1 text-sm text-site-muted">{CATEGORIES[c].intro}</p>
									<ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
										{items.map((f) => {
											const hasPage = !!f.walkthrough?.length;
											return (
												<li key={f.slug} className="cs-card flex flex-col border border-site-line bg-site-surface p-5 sm:p-6">
													{f.cardShot && <ShotFigure shots={f.cardShot} captionless className="mb-4" />}
													<p className={`${LABEL} text-site-muted`}>
														<span className="text-accent">{STATUS_LABEL[f.status]}</span>
														{f.flagship && " · Flagship"}
													</p>
													<h4 className="mt-2 font-display text-lg leading-snug font-bold text-site-ink">
														{hasPage ? (
															<Link href={`/case-study/${f.slug}`} className={`inline-flex min-h-11 items-center underline-offset-4 hover:text-accent hover:underline ${LINK}`}>
																{f.title}
															</Link>
														) : (
															f.title
														)}
													</h4>
													<p className="mt-2 text-sm text-site-ink-2">{f.summary}</p>
													{f.skills.length > 0 && (
														<ul aria-label="Skills" className="mt-3 flex flex-wrap gap-1.5">
															{f.skills.map((id) => {
																const shown = skills.some((k) => k.id === id);
																const label = SKILLS[id].heading;
																return (
																	<li key={id}>
																		{shown ? (
																			<a href={`#skill-${id}`} className={`inline-flex min-h-6 items-center border border-site-line-2 px-2 text-xs text-site-ink-2 hover:border-accent hover:text-accent ${LINK}`}>
																				{label}
																			</a>
																		) : (
																			<span className="inline-flex min-h-6 items-center border border-site-line px-2 text-xs text-site-muted">{label}</span>
																		)}
																	</li>
																);
															})}
														</ul>
													)}
													{hasPage && (
														<p className="mt-4 pt-1 text-sm">
															<Link href={`/case-study/${f.slug}`} className={`inline-flex min-h-11 items-center font-medium text-site-ink underline underline-offset-4 hover:text-accent ${LINK}`}>
																Read the walkthrough<span className="sr-only">: {f.title}</span>
															</Link>
														</p>
													)}
												</li>
											);
										})}
									</ul>
								</div>
							);
						})}
					</div>
				</Section>

				<Section id="how-it-works" n={3} title="How it works" intro="A request travels top to bottom. Most pages are answered from the cache at the edge and never touch the database.">
					<ol className="max-w-3xl border-l-2 border-accent">
						{cs.architecture.map((a) => (
							<li key={a.title} className="relative py-3 pl-6">
								<span aria-hidden className="absolute top-[1.15rem] -left-1.25 h-2 w-2 bg-accent" />
								<h3 className={`${LABEL} text-site-ink`}>{a.title}</h3>
								<p className="mt-1 text-site-ink-2">{a.body}</p>
							</li>
						))}
					</ol>
				</Section>

				<Section id="decisions" n={4} title="Key decisions" intro="Each choice, the reason for it and the trade-off accepted.">
					<div className="grid gap-5 lg:grid-cols-2">
						{cs.decisions.map((d) => (
							<article key={d.id} id={`decision-${d.id}`} className="scroll-mt-24 border border-site-line bg-site-surface p-5 sm:p-6">
								<p className={`${LABEL} text-accent`}>{d.area}</p>
								<h3 className="mt-2 font-display text-xl leading-snug font-bold text-site-ink">{d.title}</h3>
								<dl className="mt-4 space-y-3">
									<Row label="Why" tone="accent">
										{d.why}
									</Row>
									<Row label="Trade-off">{d.tradeoff}</Row>
								</dl>
							</article>
						))}
					</div>
				</Section>

				<Section id="challenges" n={5} title="Challenges and how they were solved" intro="Real problems from the project log, with the cause, the fix and what came of it.">
					<ol className="space-y-5">
						{cs.challenges.map((c, i) => (
							<li key={c.id}>
								<article id={`challenge-${c.id}`} className="scroll-mt-24 border border-site-line bg-site-surface p-5 sm:p-7">
									<p className={`${LABEL} text-site-muted`}>
										<span className="text-accent">{String(i + 1).padStart(2, "0")}</span> · {c.area}
									</p>
									<h3 className="mt-2 font-display text-xl leading-snug font-bold text-site-ink sm:text-2xl">{c.title}</h3>
									<dl className="mt-4 max-w-3xl space-y-3">
										<Row label="Problem">{c.problem}</Row>
										{c.cause && <Row label="Cause">{c.cause}</Row>}
										<Row label="Fix" tone="accent">
											{c.fix}
										</Row>
										<Row label="Result">{c.result}</Row>
									</dl>
								</article>
							</li>
						))}
					</ol>
				</Section>

				<Section id="skills" n={6} title="Skills this shows" intro="Each skill links to the feature page that proves it.">
					<ul className="grid gap-5 sm:grid-cols-2">
						{skills.map((k) => (
							<li key={k.id} id={`skill-${k.id}`} className="cs-card scroll-mt-24 border border-site-line bg-site-surface p-5">
								<h3 className="font-display text-lg font-bold text-site-ink">{k.heading}</h3>
								<p className="mt-2 text-site-ink-2">{k.claim}</p>
								<p className="mt-3 text-sm text-site-muted">
									Shown in:{" "}
									{k.proof.map((f, i) => (
										<span key={f.slug}>
											{i > 0 && ", "}
											<Link href={`/case-study/${f.slug}`} className={`inline-flex min-h-6 items-center font-medium text-site-ink underline underline-offset-4 hover:text-accent ${LINK}`}>
												{f.title}
											</Link>
										</span>
									))}
								</p>
							</li>
						))}
					</ul>
				</Section>

				<Section id="results" n={7} title="Results" intro="Measured, not estimated. Lighthouse figures are the median of three runs.">
					<dl className="grid border-t border-l border-site-line sm:grid-cols-2 lg:grid-cols-3">
						{cs.results.map((r) => (
							<div key={r.label} className="border-r border-b border-site-line bg-site-surface px-5 py-5">
								<dt className={`${LABEL} text-site-muted`}>{r.label}</dt>
								<dd className="mt-2 font-display text-xl leading-snug font-bold text-site-ink">
									<Marked text={r.value} />
								</dd>
							</div>
						))}
					</dl>
				</Section>

				<Section id="changelog" n={8} title="Changelog" intro="What changed and when, newest first, from the project log.">
					<ol className="max-w-3xl border-l-2 border-site-line">
						{changelog.map((c) => (
							<li key={changelogKey(c)} className="cs-card relative py-3 pl-6">
								<span aria-hidden className="absolute top-[1.15rem] -left-1.25 h-2 w-2 bg-accent" />
								<p className={`${LABEL} text-site-muted`}>
									<time dateTime={c.date}>{formatDate(c.date)}</time> · <span className="text-accent">{c.category}</span>
								</p>
								<p className="mt-1 text-site-ink-2">
									<Marked text={c.text} />
									{c.feature && caseStudyPages().some((f) => f.slug === c.feature) && (
										<>
											{" "}
											<Link href={`/case-study/${c.feature}`} className={`inline-flex min-h-11 items-center font-medium text-site-ink underline underline-offset-4 hover:text-accent ${LINK}`}>
												See the page
											</Link>
										</>
									)}
								</p>
							</li>
						))}
					</ol>
				</Section>

				<Section id="next" n={9} title="What's next" intro="Being clear about what isn't finished yet.">
					<ul className="max-w-3xl space-y-3">
						{cs.next.map((item) => (
							<li key={item} className="flex gap-3 text-site-ink-2">
								<span aria-hidden className="mt-[0.6em] h-2 w-2 shrink-0 bg-accent" />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</Section>

				<Section id="contact" n={10} title={cs.cta.heading}>
					<p className="max-w-2xl text-site-ink-2">{cs.cta.body}</p>
					<ul className="mt-5 flex flex-wrap gap-3">
						<li>
							<a href={`mailto:${cs.cta.email}`} className={CHIP}>
								Email me
							</a>
						</li>
						<li>
							<a href={SITE_URL} className={CHIP}>
								Visit merkadoph.se
							</a>
						</li>
						{linkedin && (
							<li>
								<a href={linkedin} rel="noopener noreferrer" className={CHIP}>
									LinkedIn<span className="sr-only"> (opens the LinkedIn profile)</span>
								</a>
							</li>
						)}
					</ul>
				</Section>

				<section aria-label="How it was made" className="border border-dashed border-site-line-2 p-5 sm:p-6">
					<p className="max-w-3xl text-site-ink-2">{cs.process}</p>
				</section>
			</div>
		</main>
	);
}
