"use client";

import { useId, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { SubmitButton } from "@/components/ui/submit-button";
import { MAX_FILES_PER_UPLOAD, UPLOAD_PICK_ACCEPT } from "@/lib/upload-rules";
import { convertBatch, describe } from "@/lib/webp-convert";
import { UploadRulesNote } from "./upload-rules-note";

type Props = { action: (formData: FormData) => void | Promise<void>; bucket: string; path: string };

/**
 * Admin → Media upload form. Picked JPG/PNG files are converted to WebP in the browser and swapped into the file
 * input before the form is sent, so the Server Action (and its WebP-only check) is unchanged. The page renders it
 * with a `key` per folder and flash message, and `submit` empties the input, so it starts empty after every upload.
 */
export function MediaUploadForm({ action, bucket, path }: Props) {
	const id = useId();
	const rulesId = `${id}-rules`;
	const statusId = `${id}-status`;
	const inputRef = useRef<HTMLInputElement>(null);
	const generation = useRef(0);
	const [converting, setConverting] = useState(false);
	const [lines, setLines] = useState<string[]>([]);
	const [error, setError] = useState("");

	const onPick = async (list: FileList | null) => {
		const input = inputRef.current;
		if (!input) return;
		const mine = ++generation.current; // a newer pick replaces one still converting
		setError("");
		setLines([]);
		if (!list?.length) return;
		const files = Array.from(list);
		if (files.length > MAX_FILES_PER_UPLOAD) {
			input.value = "";
			return setError(`Upload up to ${MAX_FILES_PER_UPLOAD} images at a time.`);
		}
		setConverting(true);
		try {
			const out = await convertBatch(files);
			if (mine !== generation.current) return;
			const dt = new DataTransfer();
			out.forEach((c) => dt.items.add(c.file));
			input.files = dt.files;
			setLines(out.map(describe));
		} catch (err) {
			if (mine !== generation.current) return;
			input.value = "";
			setError(err instanceof Error ? err.message : "These images couldn't be converted.");
		} finally {
			if (mine === generation.current) setConverting(false);
		}
	};

	// The files are already in formData, so the input can be emptied at once: a second click on Upload after the
	// redirect then can't send the same files again, even when the flash message (and so the key) is unchanged.
	const submit = async (formData: FormData) => {
		if (inputRef.current) inputRef.current.value = "";
		setLines([]);
		return action(formData);
	};

	const onSubmit = (e: React.FormEvent) => {
		if (!converting) return;
		e.preventDefault();
		setError("Wait until the images are converted, then press Upload.");
	};

	return (
		<form action={submit} onSubmit={onSubmit} className="flex flex-col gap-1.5">
			<div className="flex gap-2">
				<input type="hidden" name="bucket" value={bucket} />
				<input type="hidden" name="path" value={path} />
				{/* Stays enabled while converting so keyboard focus isn't lost; a new pick replaces the one converting. */}
				<input
					ref={inputRef}
					type="file"
					name="files"
					multiple
					required
					accept={UPLOAD_PICK_ACCEPT}
					aria-label="Images to upload (JPG, PNG or WebP)"
					aria-describedby={`${rulesId} ${statusId}`}
					aria-busy={converting}
					onChange={(e) => onPick(e.target.files)}
					className="block w-full min-w-0 text-sm text-slate-600 dark:text-slate-400 file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:px-3 file:text-sm file:font-medium file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-200 dark:hover:file:bg-slate-700 sm:w-56"
				/>
				{/* Always shown (no layout jump); a press while converting is stopped in onSubmit. */}
				<SubmitButton variant="accent" pendingLabel="Uploading…">
					<Upload className="h-4 w-4" aria-hidden /> Upload
				</SubmitButton>
			</div>
			<UploadRulesNote id={rulesId} />
			<div id={statusId} role="status" aria-live="polite" className="text-xs">
				{converting && (
					<p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
						<Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> Converting to WebP…
					</p>
				)}
				{error && <p className="text-red-700 dark:text-red-300">{error}</p>}
				{lines.length > 0 && (
					<ul className="space-y-0.5 text-teal-800 dark:text-teal-300">
						{lines.map((l, i) => (
							<li key={i}>{l}</li>
						))}
					</ul>
				)}
			</div>
		</form>
	);
}
