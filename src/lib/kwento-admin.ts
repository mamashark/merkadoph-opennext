import "server-only";
import { audit, type AuditEntry } from "@/lib/audit";
import { deletePrefix, kwentoPrefix } from "@/lib/media";
import { kwentoPath } from "@/lib/kwento-shared";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Kwentong Sari-Sari: erasure and retention (spec v3 §6.2.8, Kay #11; Sig M3; Dana D3, D4). Service role: callers must
 * have passed requireAdmin(), or be the housekeeping cron behind CRON_SECRET. Nothing here purges page caches (that
 * needs a Server Action); the admin actions purge around these calls. Rows deleted by retention are never public
 * (archived or never-published drafts), so the cron needs no purge.
 */

const DAY = 24 * 60 * 60 * 1000;
/** Kay #11: an archived (withdrawn) story is deleted 24 months after it was withdrawn. */
export const ARCHIVED_RETENTION_DAYS = 730;
/** Dana D3: a never-published draft untouched for 12 months is deleted with its photos. */
export const DRAFT_RETENTION_DAYS = 365;
/** Rows handled per run, so one cron call stays short; the rest go on the next run. */
const RETENTION_BATCH = 25;

/**
 * Every public path this story has had: its current one plus the old slugs that redirect to it (onSlugChange() keeps
 * redirects pointing at the current path, so one hop finds them all; a second pass catches anything left over).
 */
async function storyPaths(slug: string): Promise<string[]> {
	const db = createAdminClient();
	const paths = new Set([kwentoPath(slug)]);
	for (let pass = 0; pass < 3; pass++) {
		const { data, error } = await db.from("redirects").select("from_path").in("to_path", [...paths]);
		if (error) throw new Error(`Couldn't read redirects: ${error.message}`);
		const before = paths.size;
		for (const r of (data ?? []) as { from_path: string }[]) if (r.from_path.startsWith("/kwentong-sari-sari/")) paths.add(r.from_path);
		if (paths.size === before) break;
	}
	return [...paths];
}

export type EraseResult = { slug: string; photosDeleted: number; redirectsDeleted: number };

/**
 * Deletes one story for good (Dana D4 / Sig M3), in this order: its R2 folder (if that fails, nothing else happens
 * and the caller can retry) → redirects from or to any of its paths → the row → earlier audit summaries for it are
 * redacted to "[erased]" (who, when and what action stay) → one audit line with the id only.
 * A published row must be hidden (archived) and purged by the caller first. Returns null when the row is gone already.
 */
export async function eraseKwentoEntry(id: string, reason: "request" | "retention-archived" | "retention-draft", actor?: AuditEntry["actor"]): Promise<EraseResult | null> {
	const db = createAdminClient();
	const { data: row, error } = await db.from("kwento_entries").select("id,slug,status").eq("id", id).maybeSingle();
	if (error) throw new Error(`Couldn't load the story: ${error.message}`);
	if (!row) return null;
	if (row.status === "published") throw new Error("Hide the story before deleting it.");

	// 1. Photos first: if R2 fails, the row stays (archived or draft, never public) so the delete can be retried.
	let photosDeleted: number;
	try {
		photosDeleted = await deletePrefix("kwento", kwentoPrefix(row.id as string).slice("kwento/".length));
	} catch (e) {
		throw new Error(`R2: ${e instanceof Error ? e.message : "photos not deleted"}`);
	}

	// 2. Old links (Dana D4): the slug comes from the title and may identify someone.
	const paths = await storyPaths(row.slug as string);
	const list = paths.map((p) => `"${p.replace(/"/g, "")}"`).join(",");
	const { count: redirectsDeleted, error: redirectError } = await db.from("redirects").delete({ count: "exact" }).or(`from_path.in.(${list}),to_path.in.(${list})`);
	if (redirectError) throw new Error(`Couldn't delete the story's redirects: ${redirectError.message}`);

	// 3. The row.
	const { error: deleteError } = await db.from("kwento_entries").delete().eq("id", id);
	if (deleteError) throw new Error(`Couldn't delete the story: ${deleteError.message}`);

	// 4. Earlier audit lines carry the title in their summary (upsertRow): keep the line, drop the text.
	const { error: redactError } = await db.from("audit_logs").update({ summary: "[erased]" }).eq("entity", "kwento_entries").eq("entity_id", id);
	if (redactError) console.error("[kwento] audit redaction failed", redactError.message);
	await audit({
		kind: "admin",
		action: reason === "request" ? "kwento_entries.erase" : "kwento_entries.retention_delete",
		entity: "kwento_entries",
		entityId: id,
		summary: reason === "request" ? "kwento entry erased on request" : reason === "retention-archived" ? "withdrawn 24 months ago: deleted" : "draft untouched 12 months: deleted",
		...(actor ? { actor } : {}),
	});
	return { slug: row.slug as string, photosDeleted, redirectsDeleted: redirectsDeleted ?? 0 };
}

/**
 * Housekeeping for Kwentong Sari-Sari (Kay #11, Dana D3). NOT scheduled yet: runMaintenance() calls it only when
 * KWENTO_RETENTION_ENABLED is switched on in src/lib/maintenance.ts (Kay's OK). With `dryRun` (the default) it only
 * counts what would be deleted.
 *   - archived rows whose archived_at is more than 24 months ago (status = 'archived', Sig m7), with their R2 folder,
 *     redirects and audit summaries;
 *   - never-published drafts (status = 'draft', published_at is null) not updated for 12 months, the same way.
 * Each row is handled on its own; one failure doesn't stop the others. Returns counts (and errors) for the cron log.
 */
export async function runKwentoRetention({ dryRun = true, now = Date.now() }: { dryRun?: boolean; now?: number } = {}) {
	const db = createAdminClient();
	const out: Record<string, number | string | boolean> = { dryRun };
	const steps = [
		{
			key: "archived",
			reason: "retention-archived" as const,
			query: () =>
				db
					.from("kwento_entries")
					.select("id")
					.eq("status", "archived")
					.lt("archived_at", new Date(now - ARCHIVED_RETENTION_DAYS * DAY).toISOString())
					.order("archived_at", { ascending: true })
					.limit(RETENTION_BATCH),
		},
		{
			key: "drafts",
			reason: "retention-draft" as const,
			query: () =>
				db
					.from("kwento_entries")
					.select("id")
					.eq("status", "draft")
					.is("published_at", null)
					.lt("updated_at", new Date(now - DRAFT_RETENTION_DAYS * DAY).toISOString())
					.order("updated_at", { ascending: true })
					.limit(RETENTION_BATCH),
		},
	];
	for (const step of steps) {
		const { data, error } = await step.query();
		if (error) {
			out[step.key] = `error: ${error.message}`;
			continue;
		}
		const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
		if (dryRun) {
			out[step.key] = ids.length;
			continue;
		}
		let done = 0;
		const failures: string[] = [];
		for (const id of ids) {
			try {
				if (await eraseKwentoEntry(id, step.reason, { id: null, email: null })) done++;
			} catch (e) {
				failures.push(e instanceof Error ? e.message : "failed");
			}
		}
		out[step.key] = failures.length ? `${done} deleted, ${failures.length} failed: ${failures[0]}` : done;
	}
	return out;
}
