/* Wires the case-study content into the build-time integrity check (src/lib/case-study/integrity.ts). Called from generateStaticParams. */
import { caseStudy } from "../case-study-content";
import { CHANGELOG } from "./changelog";
import { FEATURES, featureMetaTitle } from "./features";
import { assertCaseStudyIntegrity } from "./integrity";
import manifest from "./shots-manifest.json";
import type { ShotManifest } from "./types";

export function caseStudyIntegrity() {
	assertCaseStudyIntegrity({
		hubUpdated: caseStudy.updated,
		decisions: caseStudy.decisions,
		challenges: caseStudy.challenges,
		features: FEATURES,
		changelog: CHANGELOG,
		manifest: manifest as ShotManifest,
		metadata: [
			{ where: "/case-study", title: caseStudy.title, description: caseStudy.description },
			...FEATURES.filter((f) => f.walkthrough?.length).map((f) => ({ where: `/case-study/${f.slug}`, title: featureMetaTitle(f), description: f.summary })),
		],
	});
}
