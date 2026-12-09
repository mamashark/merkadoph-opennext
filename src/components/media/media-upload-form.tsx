"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { SubmitButton } from "@/components/ui/submit-button";
import { MAX_FILES_PER_UPLOAD, UPLOAD_PICK_ACCEPT } from "@/lib/upload-rules";
import { convertBatch, describe } from "@/lib/webp-convert";
import { UploadRulesNote } from "./upload-rules-note";

type Props = { action: (formData: FormData) => void | Promise<void>; bucket: string; path: string };

/**
 * Admin → Media upload form. Picked JPG/PNG files are converted to WebP in the browser and swapped into the file
 * input before the form is sent, so the Server Action (and its WebP-only check) is unchanged.
 */
export function MediaUploadForm({ action, bucket, path }: Props) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [converting, setConverting] = useState(false);
	const [ready, setReady] = useState(false);
	const [lines, setLines] = useState<string[]>([]);
	const [error, setError] = useState("");

	const onPick = async (list: FileList | null) => {
		const input = inputRef.current;
		setError("");
		setLines([]);
		setReady(false);
		if (!input || !list?.length) return;
		const files = Array.from(list);
		if (files.length > MAX_FILES_PER_UPLOAD) {
			input.value = "";
			return setError(`Upload up to ${MAX_FILES_PER_UPLOAD} images at a time.`);
		}
		setConverting(true);
		try {
			const out = await convertBatch(files);
			const dt = new DataTransfer();
			out.forEach((c) => dt.items.add(c.file));
			input.files = dt.files;
			setLines(out.map(describe));
			setReady(true);
		} catch (err) {
			input.value = "";
			setError(err instanceof Error ? err.message : "These images couldn't be converted.");
		} finally {
			setConverting(false);
		}
	};

	return (
		<form action={action} className="flex flex-col gap-1.5">
			<div className="flex gap-2">
				<input type="hidden" name="bucket" value={bucket} />
				<input type="hidden" name="path" value={path} />
				<input
					ref={inputRef}
					type="file"
					name="files"
					multiple
					required
					accept={UPLOAD_PICK_ACCEPT}
					aria-label="Images to upload (JPG, PNG or WebP)"
					aria-describedby="upload-rules upload-status"
					onChange={(e) => onPick(e.target.files)}
					disabled={converting}
					className="block w-full min-w-0 text-sm text-slate-600 dark:text-slate-400 file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:px-3 file:text-sm file:font-medium file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-200 dark:hover:file:bg-slate-700 sm:w-56"
				/>
				{converting ? (
					<span className="inline-flex h-10 shrink-0 items-center gap-2 px-3 text-sm text-slate-600 dark:text-slate-400">
						<Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Converting…
					</span>
				) : (
					<SubmitButton variant="accent" pendingLabel="Uploading…">
						<Upload className="h-4 w-4" aria-hidden /> Upload
					</SubmitButton>
				)}
			</div>
			<UploadRulesNote id="upload-rules" />
			<div id="upload-status" role="status" aria-live="polite" className="text-xs">
				{error && <p className="text-red-700 dark:text-red-300">{error}</p>}
				{ready && lines.length > 0 && (
					<ul className="space-y-0.5 text-teal-800 dark:text-teal-300">
						{lines.map((l) => (
							<li key={l}>{l}</li>
						))}
					</ul>
				)}
			</div>
		</form>
	);
}
