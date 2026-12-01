import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminGetKwento } from "@/lib/kwento";
import { param } from "@/lib/content";
import { UUID } from "@/lib/validation";
import { StoryView } from "@/components/kwento/story-view";
import { KwentoCardView } from "@/components/kwento/kwento-card";
import s from "@/components/kwento/kwento.module.css";
import { cn } from "@/lib/ui";

export const metadata: Metadata = { title: "Story preview", robots: { index: false, follow: false } };

/**
 * Preview of the saved version (spec v3 §6.2.4): the wall card and the story page, at full width or phone width
 * (?w=phone). Behind requireAdmin() and under /admin (noindex), so draft photo URLs never reach a public page (Sig a3).
 */
export default async function KwentoPreviewPage({ params, searchParams }: PageProps<"/admin/kwento/[id]/preview">) {
	await requireAdmin();
	const { id } = await params;
	if (!UUID.test(id)) notFound();
	const item = await adminGetKwento(id);
	if (!item) notFound();
	const phone = param(await searchParams, "w") === "phone";
	const story = { ...item, cover: item.photos[0] ?? null };
	const tab = (on: boolean) => cn("inline-flex min-h-10 items-center border px-3 text-sm", on ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : "border-slate-300 dark:border-slate-700");

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-slate-600 dark:text-slate-400">
					Preview of the saved version{item.status !== "published" && " (not public)"}. <Link href={`/admin/kwento/${item.id}/edit`} className="underline">Back to the editor</Link>
				</p>
				<nav aria-label="Preview width" className="flex gap-2">
					<Link href={`/admin/kwento/${item.id}/preview`} aria-current={!phone ? "page" : undefined} className={tab(!phone)}>
						Full width
					</Link>
					<Link href={`/admin/kwento/${item.id}/preview?w=phone`} aria-current={phone ? "page" : undefined} className={tab(phone)}>
						Phone (390px)
					</Link>
				</nav>
			</div>
			<div className={cn(s.accent, "mx-auto overflow-hidden rounded-lg border border-slate-200 bg-site-bg text-site-ink dark:border-slate-800", phone ? "max-w-[390px]" : "max-w-6xl")}>
				<div className="px-4 py-10 sm:px-6">
					<p className="mb-6 font-label text-xs tracking-[0.14em] text-site-muted uppercase">Card on the wall</p>
					<div className="mb-14 max-w-sm">
						<KwentoCardView story={story} href={null} />
					</div>
					<p className="mb-2 font-label text-xs tracking-[0.14em] text-site-muted uppercase">Story page</p>
					<StoryView story={story} shareUrl={null} />
				</div>
			</div>
		</div>
	);
}
