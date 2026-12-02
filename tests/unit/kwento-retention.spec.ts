import { test, expect } from "@playwright/test";
import { runRetentionSteps, type RetentionStep } from "../../src/lib/kwento-retention";

/* Kwento retention loop (Kay 2026-12-02, Arvid m10): while the switch is off the cron runs a dry run. */

const steps = (over: Partial<Record<"archived" | "drafts", Awaited<ReturnType<RetentionStep["due"]>>>> = {}): RetentionStep[] => [
	{ key: "archived", reason: "retention-archived", due: async () => over.archived ?? { ids: ["a1", "a2"], total: 30 } },
	{ key: "drafts", reason: "retention-draft", due: async () => over.drafts ?? { ids: ["d1"], total: 1 } },
];

test("a dry run counts the full totals and never erases", async () => {
	const erased: string[] = [];
	const out = await runRetentionSteps(steps(), { dryRun: true, erase: async (id) => (erased.push(id), true) });
	expect(out).toEqual({ dryRun: true, archived: 30, drafts: 1 });
	expect(erased).toEqual([]);
});

test("a real run erases each due row with its reason and counts them", async () => {
	const erased: string[] = [];
	const out = await runRetentionSteps(steps(), { dryRun: false, erase: async (id, reason) => (erased.push(`${id}:${reason}`), true) });
	expect(out).toEqual({ dryRun: false, archived: 2, drafts: 1 });
	expect(erased).toEqual(["a1:retention-archived", "a2:retention-archived", "d1:retention-draft"]);
});

test("one failing step or row doesn't stop the others", async () => {
	const out = await runRetentionSteps(steps({ archived: { error: "db down" } }), {
		dryRun: false,
		erase: async () => {
			throw new Error("R2: nope");
		},
	});
	expect(out).toEqual({ dryRun: false, archived: "error: db down", drafts: "0 deleted, 1 failed: R2: nope" });
});
