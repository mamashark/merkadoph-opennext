import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ExternalLink, House, MapPin, NotebookPen, Pencil, Plus } from "lucide-react";
import { KWENTO_ERRORS, KWENTO_NOTICES } from "./notices";
import { STATUS_LABEL, STATUS_TONE } from "./kwento-form";
import { requireAdmin } from "@/lib/auth";
import { adminKwentoTags, adminListKwento, KIND_LABEL, KWENTO_KINDS, KWENTO_STATUSES, kwentoPath } from "@/lib/kwento";
import { messageFor, pageParam, param } from "@/lib/content";
import { formatDate } from "@/lib/datetime";
import { UUID } from "@/lib/validation";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { ListToolbar, listParams } from "@/components/admin/list-toolbar";
import { EmptyState, Thumb } from "@/components/admin/row-actions";
import { Badge } from "@/components/admin/status-badge";
import { Alert, FlashMessage } from "@/components/ui/alert";
import { buttonClass, cardClass } from "@/lib/ui";

export const metadata: Metadata = { title: "Kwentong Sari-Sari" };

const PER_PAGE = 20;

export default async function KwentoAdminPage({ searchParams }: PageProps<"/admin/kwento">) {
	await requireAdmin();
	const params = await searchParams;
	// Only known values are used (guidelines §0.6); the loader checks them again.
	const raw = { kind: param(params, "kind"), status: param(params, "status") };
	const values = {
		q: param(params, "q").trim(),
		kind: (KWENTO_KINDS as readonly string[]).includes(raw.kind) ? raw.kind : "",
		status: (KWENTO_STATUSES as readonly string[]).includes(raw.status) ? raw.status : "",
		tag: param(params, "tag").trim().slice(0, 40),
		sort: param(params, "sort"),
	};
	const page = pageParam(params);
	const [{ rows, total }, tags] = await Promise.all([adminListKwento({ ...values, page, perPage: PER_PAGE }), adminKwentoTags().catch(() => [] as string[])]);
	const filtered = !!(values.q || values.kind || values.status || values.tag);
	const notice = param(params, "notice");
	const erasedId = notice === "erased" && UUID.test(param(params, "id")) ? param(params, "id") : null;

	return (
		<>
			<PageHeader
				title="Kwentong Sari-Sari"
				description="Stories from the shop at Torslanda torg: one-liners, counter notes and photo stories."
				breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Kwentong Sari-Sari" }]}
				actions={
					<Link href="/admin/kwento/new" className={buttonClass("primary")}>
						<Plus className="h-4 w-4" aria-hidden /> New story
					</Link>
				}
			/>

			<div className="space-y-4">
				{erasedId ? (
					<Alert>
						{KWENTO_NOTICES.erased} <span className="font-mono text-xs">Entry id: {erasedId}</span>
					</Alert>
				) : (
					<FlashMessage notice={messageFor(KWENTO_NOTICES, notice)} error={messageFor(KWENTO_ERRORS, param(params, "error"))} />
				)}

				<div className={cardClass}>
					<ListToolbar
						basePath="/admin/kwento"
						values={values}
						searchPlaceholder="Search title, story or translation…"
						filters={[
							{ name: "status", label: "Status", options: [{ label: "Any", value: "" }, ...KWENTO_STATUSES.map((s) => ({ label: STATUS_LABEL[s], value: s }))] },
							{ name: "kind", label: "Card", options: [{ label: "Any", value: "" }, ...KWENTO_KINDS.map((k) => ({ label: KIND_LABEL[k], value: k }))] },
							{ name: "tag", label: "Tag", options: [{ label: "Any", value: "" }, ...(values.tag && !tags.includes(values.tag) ? [values.tag] : []).concat(tags).map((t) => ({ label: t, value: t }))] },
						]}
						sorts={[
							{ label: "Last updated", value: "" },
							{ label: "Publish date", value: "published" },
							{ label: "Weight", value: "weight" },
							{ label: "Title A–Z", value: "title" },
						]}
					/>
					{rows.length === 0 ? (
						<EmptyState
							icon={NotebookPen}
							title={filtered ? "No stories match your filters" : "No stories yet"}
							description={filtered ? "Try a different search or filter." : "Add a one-liner, a counter note or a photo story. Every name and photo needs consent first."}
							action={
								!filtered && (
									<Link href="/admin/kwento/new" className={buttonClass("primary")}>
										<Plus className="h-4 w-4" aria-hidden /> New story
									</Link>
								)
							}
						/>
					) : (
						<ul className="divide-y divide-slate-100 dark:divide-slate-800">
							{rows.map((r) => {
								const live = r.status === "published" && !!r.published_at && new Date(r.published_at) <= new Date();
								return (
									<li key={r.id} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
										<Thumb src={r.cover?.thumb_url ?? null} icon={NotebookPen} />
										<div className="min-w-0 flex-1">
											<Link href={`/admin/kwento/${r.id}/edit`} className="block truncate font-medium text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300">
												{r.title}
											</Link>
											<div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
												<Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
												<span>{KIND_LABEL[r.kind]}</span>
												{r.photo_count > 0 && (
													<span className="inline-flex items-center gap-1">
														<Camera className="h-3.5 w-3.5" aria-hidden /> {r.photo_count}
													</span>
												)}
												{r.published_at && <span>{formatDate(r.published_at, { dateStyle: "medium" })}</span>}
												{r.featured_home && (
													<span className="inline-flex items-center gap-1">
														<House className="h-3.5 w-3.5" aria-hidden /> Homepage pick
													</span>
												)}
												{r.hotspot_id && (
													<span className="inline-flex items-center gap-1">
														<MapPin className="h-3.5 w-3.5" aria-hidden /> {r.hotspot_id}
													</span>
												)}
												{r.tags.includes("sample") && <Badge tone="warning">Sample</Badge>}
											</div>
										</div>
										<div className="flex shrink-0 items-center gap-1.5">
											{live && (
												<a href={kwentoPath(r.slug)} target="_blank" rel="noreferrer" className={buttonClass("secondary", "icon")} aria-label={`View ${r.title} on the site`} title="View live">
													<ExternalLink className="h-4 w-4" aria-hidden />
												</a>
											)}
											<Link href={`/admin/kwento/${r.id}/edit`} className={buttonClass("secondary", "icon")} aria-label={`Edit ${r.title}`} title="Edit">
												<Pencil className="h-4 w-4" aria-hidden />
											</Link>
										</div>
									</li>
								);
							})}
						</ul>
					)}
				</div>

				<Pagination page={page} perPage={PER_PAGE} total={total} basePath="/admin/kwento" params={listParams(values)} />
			</div>
		</>
	);
}
