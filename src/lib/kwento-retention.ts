/**
 * The Kwentong Sari-Sari retention loop (Kay #11, Dana D3), without the database: src/lib/kwento-admin.ts
 * runKwentoRetention() supplies the queries and the erase step. No imports, so it is unit-tested on its own
 * (tests/unit/kwento-retention.spec.ts), above all that a dry run never deletes anything.
 */

export type RetentionReason = "retention-archived" | "retention-draft";
export type RetentionStep = {
	key: string;
	reason: RetentionReason;
	/** The rows due now (one batch) and how many are due in total; or the query's error. */
	due: () => Promise<{ ids: string[]; total: number } | { error: string }>;
};

/**
 * Runs each step on its own; one failure doesn't stop the others. With `dryRun` it only counts what is due (the full
 * total, not just one batch) and never calls `erase`. Returns counts (and errors) for the cron log.
 */
export async function runRetentionSteps(steps: RetentionStep[], { dryRun, erase }: { dryRun: boolean; erase: (id: string, reason: RetentionReason) => Promise<boolean> }) {
	const out: Record<string, number | string | boolean> = { dryRun };
	for (const step of steps) {
		const due = await step.due().catch((e: unknown) => ({ error: e instanceof Error ? e.message : "failed" }));
		if ("error" in due) {
			out[step.key] = `error: ${due.error}`;
			continue;
		}
		if (dryRun) {
			out[step.key] = due.total;
			continue;
		}
		let done = 0;
		const failures: string[] = [];
		for (const id of due.ids) {
			try {
				if (await erase(id, step.reason)) done++;
			} catch (e) {
				failures.push(e instanceof Error ? e.message : "failed");
			}
		}
		out[step.key] = failures.length ? `${done} deleted, ${failures.length} failed: ${failures[0]}` : done;
	}
	return out;
}
