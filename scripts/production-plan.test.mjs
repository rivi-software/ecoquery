import { describe, expect, it } from "vitest";

import { dangerousChanges, readPlan } from "./production-plan.mjs";

// Lines from real `alchemy plan --stage prod` runs.
const log = (...lines) =>
	[
		"[23:17:09.515] INFO: Plan · prod",
		"[23:17:12.843] INFO: Computing plan",
		...lines.map((line) => `[23:17:13.168] INFO: ${line}`),
	].join("\n");

const SAFE = log(
	"Plan: 1 to update, 5 binding changes",
	"[Database] noop",
	"[UsageShard1] noop",
	"[Website] update",
	"[Website/BETTER_AUTH_SECRET] update",
	"[Website/DB] noop"
);

describe(readPlan, () => {
	it("reads the summary and the resources, not their bindings", () => {
		expect(readPlan(SAFE)).toStrictEqual({
			resources: [
				{ action: "noop", name: "Database" },
				{ action: "noop", name: "UsageShard1" },
				{ action: "update", name: "Website" },
			],
			summary: "1 to update, 5 binding changes",
		});
	});

	it("ignores terminal colours", () => {
		const coloured = log(
			"\u001B[1mPlan:\u001B[22m \u001B[31m1 to replace\u001B[39m",
			"\u001B[2m[Database]\u001B[22m \u001B[31mreplace\u001B[39m"
		);
		expect(readPlan(coloured)?.resources).toStrictEqual([
			{ action: "replace", name: "Database" },
		]);
	});

	it("finds no plan when planning failed", () => {
		expect(
			readPlan("[23:17:09.515] ERROR: Missing CLOUDFLARE_API_TOKEN")
		).toBeUndefined();
	});
});

describe(dangerousChanges, () => {
	it("lets updates through", () => {
		const plan = readPlan(SAFE);
		expect(plan && dangerousChanges(plan)).toStrictEqual([]);
	});

	it("flags a replaced or deleted resource", () => {
		const plan = readPlan(
			log(
				"Plan: 1 to update, 1 to replace, 1 to delete, 6 binding changes",
				"[Database] replace",
				"[UsageShard3] delete",
				"[Website] update (renamed from Site)",
				"[Website/DB] update"
			)
		);
		expect(plan && dangerousChanges(plan)).toStrictEqual([
			{ action: "replace", name: "Database" },
			{ action: "delete", name: "UsageShard3" },
		]);
	});
});
