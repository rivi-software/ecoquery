import { describe, expect, it } from "vitest";

import { DEFAULT_AGENT_TOOL } from "./agent-log";
import { usageEventProperties } from "./usage-event";

describe(usageEventProperties, () => {
	it("names tools and models from the site's own lists", () => {
		expect(
			usageEventProperties({
				source: "form",
				tool: "ChatGPT",
				kind: "text-short",
				model: "gpt-5-mini",
				count: 3,
			})
		).toStrictEqual({
			source: "form",
			kind: "text-short",
			count: 3,
			tool: "ChatGPT",
			model: "gpt-5-mini",
		});
	});

	it.each(["Claude Code", "Codex", "Cursor", "Gemini CLI", DEFAULT_AGENT_TOOL])(
		"names the agent app %s, however it is capitalised",
		(tool) => {
			const agent = {
				source: "agent",
				kind: "text-reasoning",
				count: 1,
			} as const;
			expect(usageEventProperties({ ...agent, tool })).toMatchObject({ tool });
			expect(
				usageEventProperties({ ...agent, tool: tool.toLowerCase() })
			).toMatchObject({ tool });
		}
	);

	it.each([
		["claude-opus-4-5", "claude-opus-4-5"],
		["claude-opus-4-5-20251101", "claude-opus-4-5"],
		["claude-opus-4-5[1m]", "claude-opus-4-5"],
		["gpt-5.1-codex-max", "gpt-5-1-codex-max"],
		["gemini-2.5-pro", "gemini-2-5-pro"],
		["claude-acme-merger", "other"],
		["gpt-5-for-jane", "other"],
		["claude-555123456", "other"],
	])("sends the model %s as %s", (model, sent) => {
		expect(
			usageEventProperties({
				source: "agent",
				kind: "text-reasoning",
				model,
				count: 1,
			})
		).toMatchObject({ model: sent });
	});

	it("sends anything else an agent typed as other", () => {
		expect(
			usageEventProperties({
				source: "agent",
				tool: "Acme's secret project bot",
				kind: "text-reasoning",
				model: "internal-model-codename",
				count: 1,
			})
		).toMatchObject({ tool: "other", model: "other" });
	});

	it("says when there is no tool or model", () => {
		expect(
			usageEventProperties({
				source: "agent",
				kind: "text-standard",
				model: null,
				count: 1,
			})
		).toMatchObject({ tool: "none", model: "none" });
	});
});
