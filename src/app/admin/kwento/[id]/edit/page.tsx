import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ExternalLink, Eye, Trash2 } from "lucide-react";
import { eraseKwento, withdrawKwento } from "../../actions";
import { KwentoForm } from "../../kwento-form";
import { KWENTO_ERRORS, KWENTO_NOTICES } from "../../notices";
import { requireAdmin } from "@/lib/auth";
import { adminGetKwento, kwentoPath } from "@/lib/kwento";
import { messageFor, param } from "@/lib/content";
import { UUID } from "@/lib/validation";
import { PageHeader } from "@/components/admin/page-header";
import { FlashMessage } from "@/components/ui/alert";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { buttonClass, cardClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Edit story" };

export default async function EditKwentoPage({ params, searchParams }: PageProps<"/admin/kwento/[id]/edit">) {
	await requireAdmin();
	const { id } = await params;
	const sp = await searchParams;
	if (!UUID.test(id)) notFound();
	const item = await adminGetKwento(id);
	if (!item) notFound();

	const live = item.status === "published" && !!item.published_at && new Date(item.published_at) <= new Date();
	const archived = item.status === "archived";
	// Several publish rules can fail at once: each code shows its own fixed message.
	const errors = param(sp, "error")
		.split(",")
		.map((c) => messageFor(KWENTO_ERRORS, c))
		.filter((m): m is string => !!m);

	return (
		<>
			<PageHeader
				title={item.title}
				breadcrumbs={[
					{ label: "Admin", href: "/admin" },
					{ label: "Kwentong Sari-Sari", href: "/admin/kwento" },
					{ label: "Edit" },
				]}
				actions={
					<>
						<Link href={`/admin/kwento/${item.id}/preview`} target="_blank" className={buttonClass("secondary")}>
							<Eye className="h-4 w-4" aria-hidden /> Preview
						</Link>
						{live && (
							<a href={kwentoPath(item.slug)} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
								<ExternalLink className="h-4 w-4" aria-hidden /> View live
							</a>
						)}
					</>
				}
			/>
			<div className="mb-6 space-y-3">
				{errors.map((e) => (
					<FlashMessage key={e} error={e} />
				))}
				<FlashMessage notice={messageFor(KWENTO_NOTICES, param(sp, "notice"))} />
			</div>

			<KwentoForm key={item.updated_at} item={item} />

			<section className={`${cardClass} mt-8 divide-y divide-slate-100 border-red-200 dark:divide-slate-800 dark:border-red-900/60`} aria-label="Withdraw or delete">
				<div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-sm font-semibold text-slate-900 dark:text-white">{archived ? "Withdrawn" : "Withdraw"}</h2>
						<p className="mt-0.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
							{archived
								? item.photos.length
									? "Hidden from the site, but its photos weren't all deleted yet. Press Withdraw again to finish."
									: "Hidden from the site; its photos were deleted. The text is kept as the editorial record and deleted 24 months after withdrawal."
								: "For editorial reasons (a mistake, a duplicate, it no longer fits). Hides it at once and deletes its photos; the text is kept for 24 months. If the person asked to be removed, use Delete permanently."}
						</p>
					</div>
					{(!archived || item.photos.length > 0) && (
						<form action={withdrawKwento}>
							<input type="hidden" name="id" value={item.id} />
							<ConfirmButton message="Withdraw this story? It is hidden at once. Photos are deleted and can't be restored.">
								<Archive className="h-4 w-4" aria-hidden /> Withdraw
							</ConfirmButton>
						</form>
					)}
				</div>
				<div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-sm font-semibold text-slate-900 dark:text-white">Delete permanently</h2>
						<p className="mt-0.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
							For a removal request. Deletes the story, its photos, its old links and the title in the activity log. Can&rsquo;t be undone. Afterwards, delete the consent
							proof and note the erasure (entry id and date, no name).
						</p>
					</div>
					<form action={eraseKwento}>
						<input type="hidden" name="id" value={item.id} />
						<ConfirmButton message={`Delete “${item.title}” permanently? The story, its photos and its old links are deleted. This cannot be undone.`}>
							<Trash2 className="h-4 w-4" aria-hidden /> Delete permanently
						</ConfirmButton>
					</form>
				</div>
			</section>
		</>
	);
}
