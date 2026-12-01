# Behind the Build: maintaining the case study

The public case study lives at `/case-study` (the hub) and `/case-study/<feature>` (one page per feature that has a walkthrough).
It is a living document: when a significant feature ships or changes, it gets updated in the same branch and ships with the next release.

Ground rules:

- **Real only.** Never describe unbuilt work as done, never invent numbers, and give every measured number the date it was measured.
- **No personal data** in text or screenshots: no inbox messages, contact details, user lists, private names or private numbers. No admin screenshots.
- **Open questions stay visible.** Write anything not yet confirmed as `[CONFIRM: what is missing]`. The e2e test `tests/e2e/case-study.spec.ts` fails while any `[CONFIRM …]` text is visible, so a release can't ship with one.

## Where things live

| What | File |
|---|---|
| Hub text (title, intro, facts, decisions, challenges, results, `updated`) | `src/lib/case-study-content.ts` |
| Features with a page (walkthrough, under the hood, Highlights) | `src/lib/case-study/features/<slug>.ts` |
| Directory cards (features without a page yet) | `src/lib/case-study/features/directory.ts` |
| Feature registry (order, which features get pages) | `src/lib/case-study/features/index.ts` |
| Skills map (heading + claim per skill) | `src/lib/case-study/skills.ts` |
| Changelog (newest first) | `src/lib/case-study/changelog.ts` |
| Shot list for the capture script | `scripts/case-study-shots.config.mjs` |
| Captured images | `public/case-study/*.webp` |
| Image sizes and capture dates (written by the script) | `src/lib/case-study/shots-manifest.json` |
| Build-time checks | `src/lib/case-study/integrity.ts` (wired in `check.ts`) |
| Types | `src/lib/case-study/types.ts` |

The integrity check runs during the build (from `generateStaticParams`) and fails it with a list of problems: duplicate ids, bad dates,
a feature page without `problem`/`solution`, unknown decision/challenge/related ids, shots missing from the manifest or without alt text,
`updated` older than the newest changelog entry, and titles over 60 / descriptions over 155 characters.

## Add or update a feature

1. **A card only** (listed on the hub, no page yet): add a `card({ slug, title, summary, category, skills })` to `directory.ts`.
2. **A feature with its own page**: create `src/lib/case-study/features/<slug>.ts` exporting a `ShowcaseFeature` (see `constellation.ts`) and add it to `FEATURES` in `features/index.ts`. A feature gets a page **if and only if it has a `walkthrough`**; then it also needs `problem` and `solution`. Remove its card from `directory.ts`.
   - The page, its route, the sitemap row and the metadata come from the registry. No new route files are needed.
   - `decisions` and `challenges` reference the `id`s in `case-study-content.ts`.
   - Every claim under "Under the hood" names its `source` files and a `verified` date. Check each claim in the code before writing it.
3. **Skills**: list the feature's skills in `skills`. A skill only appears in the skills map once a feature **with a page** lists it, so every claim links to proof.
4. Bump `updated` in `case-study-content.ts` and add a changelog line (below).

## Add or change screenshots

1. Add the shot to `scripts/case-study-shots.config.mjs`. Names are `<feature>--<state>--<viewport>-<mode>.webp`, and `everywhere({...})` expands one state into desktop/mobile × light/dark. Prefer deep links (for example `/?world=events`) over clicks so the state is the same every time.
2. Build and serve a local production build, with the coming-soon gate off:

   ```bash
   npm run test:e2e:build
   npx next start -p 3310
   ```

3. In another terminal:

   ```bash
   npm run capture:case-study -- --dry-run                 # what would be written
   npm run capture:case-study -- --only <feature>          # one feature
   npm run capture:case-study -- --only <feature>--<state> # one state
   npm run capture:case-study                              # everything
   ```

   The script only captures from localhost and refuses `/admin` and `/login`. Re-running overwrites the current shot and moves the previous
   version to `case-study-archive/` (outside `public/` and ignored by git, so it is never deployed or committed). It writes the WebP files and
   updates `shots-manifest.json`. It exits non-zero if any shot fails.
4. **Open every new image** before committing and check it for personal data.
5. Reference the files from the feature (`shots: [{ file, alt, caption, viewport, state, mode }]`). Give each light shot a dark twin where one exists: the page shows the visitor's colour scheme, and print always uses the light shot.

## Add a changelog entry

Add one line at the top of `CHANGELOG` in `src/lib/case-study/changelog.ts`:

```ts
{ date: "YYYY-MM-DD", category: "New", text: "What changed, in plain words for a public reader.", feature: "<slug>" },
```

- `category` is one of `New`, `Improvement`, `UI/UX`, `Fix`, `Performance`, `Accessibility`, `Infrastructure`, `Content`.
- `feature` (optional) links the line to a feature page; `shots` (optional) lists images from the manifest.
- Only things that happened, with the date they shipped. No commit ids, bug numbers or internal paths.
- Then set `updated` in `case-study-content.ts` to at least that date (the build checks this).

## Before a release

```bash
npx tsc --noEmit
npm run lint
npm run test:e2e:build && npx playwright test tests/e2e/case-study.spec.ts tests/e2e/a11y.spec.ts tests/e2e/smoke.spec.ts
```

The `[CONFIRM]` test must pass. Check `/case-study` and every feature page at 320, 768 and 1280 px in light and dark.
Cache: the pages are in the `site` group in `src/lib/cache.ts`, so Admin → Cache → "Site settings & legal" refreshes them after a release.
