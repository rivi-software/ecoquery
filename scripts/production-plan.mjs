// Reads the output of `alchemy plan --stage prod` and fails when merging would
// replace or delete a production resource. `.github/workflows/production-plan.yml`
// runs it on every pull request.
//
//   node scripts/production-plan.mjs plan.log

import { appendFileSync, readFileSync } from "node:fs";
import { argv, env, exit } from "node:process";

/** Actions that lose what the resource holds: for a database, its data. */
const DANGEROUS = new Set(["replace", "delete"]);

// oxlint-disable-next-line no-control-regex -- strips terminal colours
const ANSI = /\u001B\[[0-9;]*m/gu;
// `[12:00:00.000] INFO: ` in front of every line Alchemy logs.
const LOG_PREFIX = /^\[[\d:.]+\] \w+: /u;
// `[Database] replace`, `[Website] update (renamed from Site)`. Bindings are
// `[Website/DB] noop`: their FQN has a slash, and they hold no data.
const RESOURCE_LINE = /^\[(?<name>[^\]/]+)\] (?<action>[a-z]+)/u;
const SUMMARY_LINE = /^Plan: (?<summary>.+)$/u;

const lineText = (line) =>
	line.replaceAll(ANSI, "").replace(LOG_PREFIX, "").trim();

/**
 * The plan's summary and every resource with its action, or `undefined` when
 * the text holds no plan (the format changed, or planning failed).
 */
export const readPlan = (log) => {
	let summary;
	const resources = [];
	for (const line of log.split("\n").map(lineText)) {
		const summaryMatch = SUMMARY_LINE.exec(line);
		if (summaryMatch) {
			({ summary } = summaryMatch.groups);
			continue;
		}
		const resourceMatch =
			summary === undefined ? null : RESOURCE_LINE.exec(line);
		if (resourceMatch) {
			resources.push({ ...resourceMatch.groups });
		}
	}
	return summary === undefined ? undefined : { resources, summary };
};

export const dangerousChanges = (plan) =>
	plan.resources.filter(({ action }) => DANGEROUS.has(action));

const markdownFor = (plan, dangers) => {
	const rows = plan.resources.map(
		({ name, action }) =>
			`| \`${name}\` | ${DANGEROUS.has(action) ? `**${action}**` : action} |`
	);
	const verdict =
		dangers.length === 0
			? "Nothing in production would be replaced or deleted."
			: "Merging would **replace or delete** production resources. A replaced or deleted database loses its data.";
	return [
		"## Production plan",
		"",
		`${plan.summary}. ${verdict}`,
		"",
		"| Resource | Action |",
		"| --- | --- |",
		...rows,
		"",
		"Secrets show as `update` because this check runs with placeholders.",
		"",
	].join("\n");
};

const main = (path) => {
	const plan = readPlan(readFileSync(path, "utf-8"));
	if (!plan) {
		console.error("::error::Found no plan in the output of alchemy plan.");
		return 1;
	}
	const dangers = dangerousChanges(plan);
	if (env.GITHUB_STEP_SUMMARY) {
		appendFileSync(env.GITHUB_STEP_SUMMARY, markdownFor(plan, dangers));
	}
	for (const { name, action } of dangers) {
		console.error(
			`::error title=Production plan::Merging would ${action} ${name} in production.`
		);
	}
	return dangers.length === 0 ? 0 : 1;
};

if (argv[1] === import.meta.filename) {
	exit(main(argv[2]));
}
