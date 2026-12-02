"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, RotateCcw, Trash2 } from "lucide-react";
import {
	BODY_MAX_CHARS,
	BODY_MAX_WORDS,
	KIND_LABEL,
	MAX_PHOTOS,
	ONELINER_MAX_WORDS,
	PHOTO_PEOPLE,
	STORY_PEOPLE,
	isNamedPhotoCredit,
	kwentoKind,
	namedContentChanged,
	photosAdded,
	wordCount,
	type DatePrecision,
	type KwentoPhoto,
	type PhotoPeople,
	type StoryPeople,
} from "@/lib/kwento-shared";
import { PHOTO_ACCEPT, PHOTO_MESSAGES, PHOTOS_PER_UPLOAD } from "@/lib/kwento-photos";
import { canEncodeWebp, preparePhoto, type PreparedPhoto } from "@/lib/kwento-resize";
import { KwentoCardView } from "@/components/kwento/kwento-card";
import s from "@/components/kwento/kwento.module.css";
import { buttonClass, cardClass, cn, hintClass, inputClass, labelClass } from "@/lib/ui";
import { uploadKwentoPhotosAction } from "./actions";

/** What the form starts from: the stored row (consent shown as stored, so a database reset shows unticked; Sig B1). */
export type StoredStory = {
	title: string;
	body: string;
	language: string;
	credit_name: string | null;
	sign_off: string | null;
	photos: KwentoPhoto[];
	consent_named: boolean;
	photo_people: PhotoPeople | null;
	story_people: StoryPeople | null;
	story_date: string | null;
	date_precision: DatePrecision;
	slug: string;
};

const PHOTO_PEOPLE_LABEL: Record<PhotoPeople, string> = {
	none: "No recognisable people",
	consented: "Everyone recognisable has agreed",
	consented_guardian: "Everyone recognisable has agreed; children with a guardian's OK",
};
const STORY_PEOPLE_LABEL: Record<StoryPeople, string> = {
	none: "It isn't about a particular person",
	not_identifiable: "It's about someone, but nobody could tell who",
	consented: "It identifies someone, and they agreed",
	consented_guardian: "It identifies a child, and a guardian agreed",
};

const LEAVE_MESSAGE = "Photos you added aren't saved yet. Leave this page anyway? They won't be part of the story.";

type Upload = { key: string; name: string; status: "preparing" | "uploading" | "failed"; error?: string; prepared?: PreparedPhoto; file: File };

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
	return (
		<section className={cardClass} aria-labelledby={id}>
			<h2 id={id} className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
				{title}
			</h2>
			<div className="space-y-4 p-5">{children}</div>
		</section>
	);
}

function Choice({ name, value, checked, onChange, label }: { name: string; value: string; checked: boolean; onChange: () => void; label: string }) {
	return (
		<label className="flex min-h-11 items-start gap-3 py-1 text-sm text-slate-800 dark:text-slate-200">
			<input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-700" />
			<span>{label}</span>
		</label>
	);
}

function Tick({ name, checked, onChange, label, hint }: { name: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
	return (
		<label className="flex min-h-11 items-start gap-3 py-1">
			<input type="checkbox" name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-700" />
			<span>
				<span className="block text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span>
				{hint && <span className="block text-xs text-slate-600 dark:text-slate-400">{hint}</span>}
			</span>
		</label>
	);
}

/**
 * The parts of the kwento editor that react as you type (spec v3 §6.2–6.3): the title and story with the live word
 * counter and card preview (kwentoKind(), the same function the save action uses), the credit and sign-off, the photos
 * (resized in the browser, uploaded in batches with progress and retry, reordered, alt text / caption / credit), and
 * the consent choices, which ask again whenever a name or a photo is new (Sig M1, the rule of the DB trigger).
 * Everything is posted with the surrounding <form>; the photos as JSON in a hidden field.
 */
export function KwentoStoryFields({ entryId, stored, archived }: { entryId: string | null; stored: StoredStory; archived: boolean }) {
	const [title, setTitle] = useState(stored.title);
	const [body, setBody] = useState(stored.body);
	const [credit, setCredit] = useState(stored.credit_name ?? "");
	const [signOff, setSignOff] = useState(stored.sign_off ?? "");
	const [photos, setPhotos] = useState<KwentoPhoto[]>(stored.photos);
	const [consentNamed, setConsentNamed] = useState(stored.consent_named);
	const [confirmNamed, setConfirmNamed] = useState(false);
	const [photoPeople, setPhotoPeople] = useState<PhotoPeople | null>(stored.photo_people);
	const [confirmPhotos, setConfirmPhotos] = useState(false);
	const [storyPeople, setStoryPeople] = useState<StoryPeople | null>(stored.story_people);
	const [webp, setWebp] = useState<"checking" | "ok" | "no">("checking");
	const [uploads, setUploads] = useState<Upload[]>([]);
	const picker = useRef<HTMLInputElement>(null);
	const ids = useId();

	useEffect(() => {
		let live = true;
		canEncodeWebp().then((ok) => live && setWebp(ok ? "ok" : "no"));
		return () => void (live = false);
	}, []);

	const words = wordCount(body);
	const kind = kwentoKind({ body, photos });
	const current = { credit_name: credit.trim() || null, sign_off: signOff.trim() || null, photos };
	const named = !!current.credit_name || !!current.sign_off || photos.some((p) => isNamedPhotoCredit(p.credit));
	const before = useMemo(() => ({ credit_name: stored.credit_name, sign_off: stored.sign_off, photos: stored.photos }), [stored]);
	const askNamed = stored.consent_named && namedContentChanged(before, current);
	const askPhotos = !!stored.photo_people && photoPeople === stored.photo_people && photosAdded(before, current);
	const missingAlt = photos.filter((p) => !p.alt.trim()).length;
	const busy = uploads.some((u) => u.status !== "failed");
	// Uploaded but not saved yet: they aren't part of the story, and tidy deletes them an hour later (Arvid m9).
	const unsaved = useMemo(() => {
		const saved = new Set(stored.photos.map((p) => p.url));
		return photos.some((p) => !saved.has(p.url));
	}, [photos, stored.photos]);
	const anchor = useRef<HTMLSpanElement>(null);
	const [blocked, setBlocked] = useState(false);
	if (blocked && !busy) setBlocked(false);

	// Leaving the page (reload, close, another site) or following a link asks first while photos would be lost.
	useEffect(() => {
		if (!busy && !unsaved) return;
		const onUnload = (e: BeforeUnloadEvent) => {
			e.preventDefault();
			e.returnValue = "";
		};
		const onClick = (e: MouseEvent) => {
			if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
			if (!link || link.getAttribute("target") === "_blank" || link.hasAttribute("download")) return;
			if (!window.confirm(LEAVE_MESSAGE)) {
				e.preventDefault();
				e.stopPropagation();
			}
		};
		window.addEventListener("beforeunload", onUnload);
		document.addEventListener("click", onClick, true);
		return () => {
			window.removeEventListener("beforeunload", onUnload);
			document.removeEventListener("click", onClick, true);
		};
	}, [busy, unsaved]);

	// While photos are still uploading, the editor's save buttons wait (the save would leave them out).
	useEffect(() => {
		const form = anchor.current?.closest("form");
		if (!form || !busy) return;
		const onSubmit = (e: SubmitEvent) => {
			e.preventDefault();
			e.stopPropagation();
			setBlocked(true);
		};
		form.addEventListener("submit", onSubmit);
		return () => form.removeEventListener("submit", onSubmit);
	}, [busy]);

	const preview = {
		slug: stored.slug || "preview",
		title: title || "Untitled story",
		body,
		language: stored.language,
		kind,
		photo_count: photos.length,
		story_date: stored.story_date,
		date_precision: stored.date_precision,
		credit_name: current.credit_name,
		sign_off: current.sign_off,
		cover: photos[0] ?? null,
	};

	const update = (i: number, patch: Partial<KwentoPhoto>) => setPhotos((list) => list.map((p, n) => (n === i ? { ...p, ...patch } : p)));
	const move = (i: number, by: -1 | 1) =>
		setPhotos((list) => {
			const next = [...list];
			const j = i + by;
			if (j < 0 || j >= next.length) return list;
			[next[i], next[j]] = [next[j], next[i]];
			return next;
		});

	/** Resize each file, then upload in batches of PHOTOS_PER_UPLOAD; failed ones stay listed with Retry. */
	async function addFiles(files: File[]) {
		if (!entryId) return;
		const room = MAX_PHOTOS - photos.length - uploads.filter((u) => u.status !== "failed").length;
		const queued: Upload[] = files.slice(0, Math.max(0, room)).map((file) => ({ key: crypto.randomUUID(), name: file.name, status: "preparing", file }));
		if (!queued.length) return;
		setUploads((u) => [...u, ...queued]);
		await run(queued);
	}

	async function run(batch: Upload[]) {
		const ready: Upload[] = [];
		for (const u of batch) {
			try {
				const prepared = u.prepared ?? (await preparePhoto(u.file));
				ready.push({ ...u, prepared, status: "uploading" });
				setUploads((list) => list.map((x) => (x.key === u.key ? { ...x, prepared, status: "uploading", error: undefined } : x)));
			} catch (e) {
				setUploads((list) => list.map((x) => (x.key === u.key ? { ...x, status: "failed", error: e instanceof Error ? e.message : PHOTO_MESSAGES.decode } : x)));
			}
		}
		for (let i = 0; i < ready.length; i += PHOTOS_PER_UPLOAD) {
			const chunk = ready.slice(i, i + PHOTOS_PER_UPLOAD);
			const fd = new FormData();
			fd.set("id", entryId!);
			// The Blob itself goes into the FormData (never fetch() a blob: URL; spec §6.3).
			for (const u of chunk) {
				fd.append("slide", u.prepared!.slide, "slide.webp");
				fd.append("thumb", u.prepared!.thumb, "thumb.webp");
				// The upload key names the stored files, so Retry after a lost response finds them instead of copying.
				fd.append("key", u.key);
			}
			const chunkKeys = new Set(chunk.map((u) => u.key));
			const res = await uploadKwentoPhotosAction(fd).catch(() => ({ ok: false as const, error: "Upload failed. Check the connection and retry." }));
			if (res.ok) {
				const { stored: added, failed } = res.data;
				setPhotos((list) => {
					const have = new Set(list.map((p) => p.url));
					const fresh = added.filter((d) => !have.has(d.url)).map(({ url, thumb_url, width, height }) => ({ url, thumb_url, width, height, alt: "", caption: "", credit: "" }));
					return [...list, ...fresh].slice(0, MAX_PHOTOS);
				});
				const done = new Set(added.map((d) => d.key));
				const errors = new Map(failed.map((f) => [f.key, f.error]));
				setUploads((list) =>
					list
						.filter((x) => !done.has(x.key))
						.map((x) => (chunkKeys.has(x.key) ? { ...x, status: "failed" as const, error: errors.get(x.key) ?? "Upload failed. Try again." } : x)),
				);
			} else {
				setUploads((list) => list.map((x) => (chunkKeys.has(x.key) ? { ...x, status: "failed", error: res.error } : x)));
			}
		}
	}

	const pickerDisabled = !entryId || archived || webp !== "ok" || photos.length >= MAX_PHOTOS;

	return (
		<>
			<span ref={anchor} hidden />
			<Section title="Story" id={`${ids}-story`}>
				<div>
					<label htmlFor="title" className={labelClass}>
						Title
					</label>
					<input id="title" name="title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={cn(inputClass, "text-base font-medium")} aria-describedby="title-hint" />
					<p id="title-hint" className={hintClass}>
						Shown publicly and used in the link. No full names.
					</p>
				</div>
				<div>
					<label htmlFor="body" className={labelClass}>
						The story
					</label>
					<textarea id="body" name="body" rows={6} maxLength={BODY_MAX_CHARS} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} aria-describedby="body-count body-hint" />
					<p id="body-count" className={cn(hintClass, "font-medium", words > BODY_MAX_WORDS && "text-red-700 dark:text-red-300")} aria-live="polite">
						{words} {words === 1 ? "word" : "words"} · {KIND_LABEL[kind]}
						{kind !== "photo" && (words <= ONELINER_MAX_WORDS ? ` (karatula, up to ${ONELINER_MAX_WORDS} words)` : ` (resibo, up to ${BODY_MAX_WORDS} words)`)}
						{words > BODY_MAX_WORDS && `: over ${BODY_MAX_WORDS} words. A longer story belongs on the blog.`}
					</p>
					<p id="body-hint" className={hintClass}>
						Could the person, or someone who knows them, tell who this is about? Then they must agree first, like a named credit, or leave out the details that give them
						away. No contact details, ages, workplaces, addresses, health, religion or visa details.
					</p>
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<div>
						<label htmlFor="credit_name" className={labelClass}>
							Credit
						</label>
						<input id="credit_name" name="credit_name" maxLength={120} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="a suki" className={inputClass} aria-describedby="credit-hint" />
						<p id="credit-hint" className={hintClass}>
							Empty = “a suki”. A first name or nickname is enough. Only with their OK.
						</p>
					</div>
					<div>
						<label htmlFor="sign_off" className={labelClass}>
							Sign-off (optional)
						</label>
						<input id="sign_off" name="sign_off" maxLength={120} value={signOff} onChange={(e) => setSignOff(e.target.value)} className={inputClass} aria-describedby="signoff-hint" />
						<p id="signoff-hint" className={hintClass}>
							Shown publicly. A name here needs the same OK as a named credit.
						</p>
					</div>
				</div>
			</Section>

			<Section title={`Photos (${photos.length} of ${MAX_PHOTOS})`} id={`${ids}-photos`}>
				<input type="hidden" name="photos" value={JSON.stringify(photos)} />
				{!entryId ? (
					<p className="text-sm text-slate-600 dark:text-slate-400">Save the draft first, then add photos (they are stored in this story&rsquo;s own folder).</p>
				) : archived ? (
					<p className="text-sm text-slate-600 dark:text-slate-400">This story was withdrawn and its photos deleted. Restore it as a draft to add photos again.</p>
				) : (
					<>
						<div className="flex flex-wrap items-center gap-3">
							<input
								ref={picker}
								id={`${ids}-picker`}
								type="file"
								multiple
								accept={PHOTO_ACCEPT}
								disabled={pickerDisabled}
								className="sr-only"
								onChange={(e) => {
									const files = Array.from(e.target.files ?? []);
									e.target.value = "";
									void addFiles(files);
								}}
							/>
							<button type="button" onClick={() => picker.current?.click()} disabled={pickerDisabled} className={buttonClass("secondary")} aria-describedby={`${ids}-photo-hint`}>
								<ImagePlus className="h-4 w-4" aria-hidden /> Add photos
							</button>
							{webp === "checking" && <span className="text-xs text-slate-600 dark:text-slate-400">Checking this browser…</span>}
						</div>
						{webp === "no" && (
							<p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
								{PHOTO_MESSAGES.noWebp} This browser can&rsquo;t make WebP files.
							</p>
						)}
						<p id={`${ids}-photo-hint`} className={hintClass}>
							{PHOTO_MESSAGES.hint} Upload photos only after the people in them agreed. New photos are part of the story once you save.
						</p>
					</>
				)}

				{uploads.length > 0 && (
					<ul className="space-y-2" aria-label="Photos being added" aria-live="polite">
						{uploads.map((u) => (
							<li key={u.key} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
								<span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">{u.name}</span>
								{u.status === "failed" ? (
									<>
										<span className="text-red-700 dark:text-red-300">{u.error}</span>
										{u.error !== PHOTO_MESSAGES.heic && u.error !== PHOTO_MESSAGES.shape && u.error !== PHOTO_MESSAGES.format && u.error !== PHOTO_MESSAGES.tooBig && (
											<button
												type="button"
												className={buttonClass("secondary", "sm")}
												onClick={() => {
													setUploads((list) => list.map((x) => (x.key === u.key ? { ...x, status: "preparing", error: undefined } : x)));
													void run([{ ...u, status: "preparing" }]);
												}}
											>
												<RotateCcw className="h-3.5 w-3.5" aria-hidden /> Retry
											</button>
										)}
										<button type="button" className={buttonClass("ghost", "sm")} onClick={() => setUploads((list) => list.filter((x) => x.key !== u.key))}>
											Dismiss
										</button>
									</>
								) : (
									<span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
										<Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {u.status === "preparing" ? "Resizing…" : "Uploading…"}
									</span>
								)}
							</li>
						))}
					</ul>
				)}

				{photos.length > 0 && (
					<ol className="space-y-4">
						{photos.map((p, i) => (
							<li key={p.url} className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800 sm:grid-cols-[120px_minmax(0,1fr)]">
								<div>
									{/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of a stored WebP */}
									<img src={p.thumb_url} alt="" width={120} height={Math.round((120 * p.height) / p.width)} className="h-auto w-[120px] bg-slate-100 dark:bg-slate-800" />
									<p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
										{i === 0 ? "Cover · " : ""}
										{p.width}×{p.height}
									</p>
									<div className="mt-2 flex gap-1">
										<button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={buttonClass("secondary", "icon")} aria-label={`Move photo ${i + 1} up`}>
											<ArrowUp className="h-4 w-4" aria-hidden />
										</button>
										<button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} className={buttonClass("secondary", "icon")} aria-label={`Move photo ${i + 1} down`}>
											<ArrowDown className="h-4 w-4" aria-hidden />
										</button>
										<button
											type="button"
											onClick={() => setPhotos((list) => list.filter((_, n) => n !== i))}
											className={buttonClass("secondary", "icon", "hover:text-red-600")}
											aria-label={`Remove photo ${i + 1}`}
										>
											<Trash2 className="h-4 w-4" aria-hidden />
										</button>
									</div>
								</div>
								<div className="space-y-3">
									<div>
										<label htmlFor={`${ids}-alt-${i}`} className={labelClass}>
											Alt text (photo {i + 1}){!p.alt.trim() && <span className="text-red-700 dark:text-red-300"> · needed to publish</span>}
										</label>
										<input id={`${ids}-alt-${i}`} maxLength={200} value={p.alt} onChange={(e) => update(i, { alt: e.target.value })} className={inputClass} />
									</div>
									<div className="grid gap-3 sm:grid-cols-2">
										<div>
											<label htmlFor={`${ids}-cap-${i}`} className={labelClass}>
												Caption
											</label>
											<input id={`${ids}-cap-${i}`} maxLength={300} value={p.caption} onChange={(e) => update(i, { caption: e.target.value })} className={inputClass} />
										</div>
										<div>
											<label htmlFor={`${ids}-credit-${i}`} className={labelClass}>
												Photo credit
											</label>
											<input id={`${ids}-credit-${i}`} maxLength={120} value={p.credit} onChange={(e) => update(i, { credit: e.target.value })} placeholder="Merkado PH" className={inputClass} />
										</div>
									</div>
								</div>
							</li>
						))}
					</ol>
				)}
				{photos.length > 0 && (
					<p className={hintClass}>
						Alt text and captions: describe what&rsquo;s shown. Don&rsquo;t name people unless they agreed to be named. Photo credit: the photographer, only if they agreed
						to be named; otherwise &ldquo;Merkado PH&rdquo;.{missingAlt > 0 && ` ${missingAlt} photo${missingAlt === 1 ? "" : "s"} still need alt text.`}
					</p>
				)}
			</Section>

			<Section title="Consent (private)" id={`${ids}-consent`}>
				{named ? (
					<>
						<Tick
							name="consent_named"
							checked={consentNamed}
							onChange={setConsentNamed}
							label="Named credit: they agreed to be named this way"
							hint="They saw the final text and agreed to be named this way. Proof saved in the consent folder. Covers the sign-off and photo credits too."
						/>
						{askNamed && (
							<div className="rounded-md bg-amber-50 p-3 dark:bg-amber-950">
								<Tick
									name="confirm_named"
									checked={confirmNamed}
									onChange={setConfirmNamed}
									label="The name changed: they agreed to this version"
									hint="A new name in the credit, sign-off or a photo credit needs their OK again. Without this tick the consent is reset when you save."
								/>
							</div>
						)}
					</>
				) : (
					<p className="text-sm text-slate-600 dark:text-slate-400">No name in the credit, sign-off or photo credits: the story is credited to &ldquo;a suki&rdquo;.</p>
				)}

				{photos.length > 0 && (
					<fieldset>
						<legend className={labelClass}>Who is in the photos (needed to publish)</legend>
						{PHOTO_PEOPLE.map((v) => (
							<Choice key={v} name="photo_people" value={v} checked={photoPeople === v} onChange={() => setPhotoPeople(v)} label={PHOTO_PEOPLE_LABEL[v]} />
						))}
						<p className={hintClass}>A face, a voice, a name tag or a distinctive tattoo counts. Upload photos only after people agreed.</p>
						{askPhotos && (
							<div className="mt-3 rounded-md bg-amber-50 p-3 dark:bg-amber-950">
								<Tick
									name="confirm_photos"
									checked={confirmPhotos}
									onChange={setConfirmPhotos}
									label="New photos: this is still true for every photo"
									hint="New photos need the choice confirmed again. Without this tick it is reset when you save."
								/>
							</div>
						)}
					</fieldset>
				)}

				<fieldset>
					<legend className={labelClass}>Does the story show who it is about? (needed to publish)</legend>
					{STORY_PEOPLE.map((v) => (
						<Choice key={v} name="story_people" value={v} checked={storyPeople === v} onChange={() => setStoryPeople(v)} label={STORY_PEOPLE_LABEL[v]} />
					))}
				</fieldset>
			</Section>

			<Section title="Card preview" id={`${ids}-preview`}>
				<p className={hintClass}>The card follows the story: photos → Polaroid · up to {ONELINER_MAX_WORDS} words → karatula · longer → resibo.</p>
				<div className={cn(s.accent, "rounded-lg bg-site-bg p-6 pt-8 text-site-ink")}>
					<div className="mx-auto max-w-sm">
						<KwentoCardView story={preview} href={null} headingLevel="h3" />
					</div>
				</div>
				{busy && <p className={hintClass}>Photos are still being added: wait before saving, or they won&rsquo;t be part of this save.</p>}
				<p role="alert" className="text-sm text-red-700 empty:hidden dark:text-red-300">
					{busy && blocked ? "Not saved yet: wait until the photos are added, then save." : ""}
				</p>
			</Section>
		</>
	);
}
