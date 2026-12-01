import Link from "next/link";
import { ArchiveRestore, Eye, Globe, Save, Send, Undo2 } from "lucide-react";
import { saveKwento } from "./actions";
import { KwentoStoryFields } from "./kwento-story-fields";
import { DATE_PRECISIONS, KWENTO_LANGUAGES, NOTES_MAX_CHARS, TRANSLATION_MAX_CHARS, type KwentoEntry } from "@/lib/kwento";
import { OUR_STORY } from "@/lib/our-story-content";
import { formatDate } from "@/lib/datetime";
import { Field, FormCard, TagsCard } from "@/components/admin/form-parts";
import { Badge } from "@/components/admin/status-badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass, hintClass, inputClass } from "@/lib/ui";

const PRECISION_LABEL = { day: "Exact day", month: "Month only", year: "Year only", none: "No date" } as const;
export const STATUS_TONE = { draft: "draft", published: "published", archived: "neutral" } as const;
export const STATUS_LABEL = { draft: "Draft", published: "Published", archived: "Withdrawn" } as const;

/**
 * The kwento editor (spec v3 §6.2), following the Bulletin admin pattern: server-rendered fields, with the parts that
 * react as you type in <KwentoStoryFields>. A new story is saved as a draft first, so photos have a folder.
 */
export function KwentoForm({ item }: { item?: KwentoEntry }) {
	const i = item;
	const live = i?.status === "published";
	const archived = i?.status === "archived";
	const slugLocked = !!i?.published_at;

	return (
		<form action={saveKwento} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
			{i && <input type="hidden" name="id" value={i.id} />}
			<div className="min-w-0 space-y-6">
				<KwentoStoryFields
					entryId={i?.id ?? null}
					archived={archived}
					stored={{
						title: i?.title ?? "",
						body: i?.body ?? "",
						language: i?.language ?? "en",
						credit_name: i?.credit_name ?? null,
						sign_off: i?.sign_off ?? null,
						photos: i?.photos ?? [],
						consent_named: i?.consent_named ?? false,
						photo_people: i?.photo_people ?? null,
						story_people: i?.story_people ?? null,
						story_date: i?.story_date ?? null,
						date_precision: i?.date_precision ?? "none",
						slug: i?.slug ?? "",
					}}
				/>

				<FormCard title="Details">
					<Field id="slug" label="URL slug" hint={slugLocked ? "Locked: this story has been published, so its link stays the same." : "Leave blank to make it from the title. No full names."}>
						<div className="flex rounded-lg shadow-sm">
							<span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">/kwentong-sari-sari/</span>
							<input id="slug" name="slug" maxLength={80} pattern="[a-zA-Z0-9\- ]*" defaultValue={i?.slug} readOnly={slugLocked} placeholder="made-from-the-title" className={`${inputClass} rounded-l-none shadow-none read-only:bg-slate-50 dark:read-only:bg-slate-800`} />
						</div>
					</Field>
					<div className="grid gap-4 sm:grid-cols-2">
						<Field id="language" label="Language of the story" hint="Screen readers read it in this language.">
							<select id="language" name="language" defaultValue={i?.language ?? "en"} className={inputClass}>
								{KWENTO_LANGUAGES.map((l) => (
									<option key={l.value} value={l.value}>
										{l.label}
									</option>
								))}
							</select>
						</Field>
						<Field id="hotspot_id" label="Linked /our-story spot" hint="Optional. The spot's dialog links to the first published story linked to it.">
							<select id="hotspot_id" name="hotspot_id" defaultValue={i?.hotspot_id ?? ""} className={inputClass}>
								<option value="">— None —</option>
								{OUR_STORY.hotspots.map((h) => (
									<option key={h.id} value={h.id}>
										{h.title}
									</option>
								))}
							</select>
						</Field>
					</div>
					<Field id="translation" label="English translation" hint={`Shown under the story when it isn't in English. Up to ${TRANSLATION_MAX_CHARS} characters.`}>
						<textarea id="translation" name="translation" rows={3} maxLength={TRANSLATION_MAX_CHARS} defaultValue={i?.translation ?? ""} className={inputClass} />
					</Field>
					<div className="grid gap-4 sm:grid-cols-2">
						<Field id="story_date" label="When it happened" hint="For month or year only, any day in that month or year.">
							<input id="story_date" name="story_date" type="date" defaultValue={i?.story_date ?? ""} className={inputClass} />
						</Field>
						<Field id="date_precision" label="Show the date as">
							<select id="date_precision" name="date_precision" defaultValue={i?.date_precision === "none" || !i ? "month" : i.date_precision} className={inputClass}>
								{DATE_PRECISIONS.filter((d) => d !== "none").map((d) => (
									<option key={d} value={d}>
										{PRECISION_LABEL[d]}
									</option>
								))}
							</select>
						</Field>
					</div>
				</FormCard>

				<FormCard title="Notes (private)">
					<Field
						id="consent_notes"
						label="Consent notes"
						hint="Where the proof is and what was agreed (e.g. 'Email 2026-12-03, first name, text v2, folder K-012'). No contact details, no children's names or ages; the proof stays in the consent folder (Microsoft 365)."
					>
						<textarea id="consent_notes" name="consent_notes" rows={3} maxLength={NOTES_MAX_CHARS} defaultValue={i?.consent_notes ?? ""} className={inputClass} />
					</Field>
					<Field id="source_notes" label="Source notes" hint="Where the story comes from (e.g. 'told by staff, summer 2024'). No names of other people, no contact details.">
						<textarea id="source_notes" name="source_notes" rows={2} maxLength={NOTES_MAX_CHARS} defaultValue={i?.source_notes ?? ""} className={inputClass} />
					</Field>
				</FormCard>
			</div>

			<aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
				<FormCard title="Publish">
					<div className="flex items-center justify-between text-sm">
						<span className="text-slate-600 dark:text-slate-400">Status</span>
						<Badge tone={STATUS_TONE[i?.status ?? "draft"]}>{STATUS_LABEL[i?.status ?? "draft"]}</Badge>
					</div>
					{i && <p className="text-xs text-slate-600 dark:text-slate-400">Updated {formatDate(i.updated_at, { dateStyle: "medium", timeStyle: "short" })}</p>}
					<div className="flex flex-col gap-2 pt-1">
						{archived ? (
							<SubmitButton name="intent" value="restore" pendingLabel="Restoring…" variant="secondary">
								<ArchiveRestore className="h-4 w-4" aria-hidden /> Restore as draft
							</SubmitButton>
						) : live ? (
							<>
								<SubmitButton name="intent" value="save" pendingLabel="Updating…" variant="accent">
									<Globe className="h-4 w-4" aria-hidden /> Update
								</SubmitButton>
								<SubmitButton name="intent" value="unpublish" pendingLabel="Unpublishing…" variant="secondary">
									<Undo2 className="h-4 w-4" aria-hidden /> Revert to draft
								</SubmitButton>
							</>
						) : (
							<>
								<SubmitButton name="intent" value="draft" pendingLabel="Saving…" variant="secondary">
									<Save className="h-4 w-4" aria-hidden /> Save draft
								</SubmitButton>
								<SubmitButton name="intent" value="publish" pendingLabel="Publishing…" variant="accent">
									<Send className="h-4 w-4" aria-hidden /> Publish
								</SubmitButton>
							</>
						)}
						{i && (
							<Link href={`/admin/kwento/${i.id}/preview`} target="_blank" className={buttonClass("ghost")}>
								<Eye className="h-4 w-4" aria-hidden /> Preview the saved version
							</Link>
						)}
					</div>
					<p className={hintClass}>Revert to draft hides it and keeps the photos (for small fixes). To take photos down, use Withdraw below.</p>
				</FormCard>

				<FormCard title="On the site">
					<label className="flex items-start gap-3">
						<input type="checkbox" name="featured_home" defaultChecked={!!i?.featured_home} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-700" />
						<span>
							<span className="block text-sm font-medium text-slate-800 dark:text-slate-200">Homepage pick</span>
							<span className="block text-xs text-slate-600 dark:text-slate-400">Shown first in the homepage band (when it&rsquo;s built).</span>
						</span>
					</label>
					<Field id="sort_order" label="Weight" hint="Optional. Higher shows first on the wall (−1000 to 1000). Default 0.">
						<input id="sort_order" name="sort_order" type="number" min={-1000} max={1000} step={1} defaultValue={i?.sort_order ?? 0} className={inputClass} />
					</Field>
				</FormCard>

				<TagsCard row={i} placeholder="ihaw-ihaw, torslanda torg" />
			</aside>
		</form>
	);
}
