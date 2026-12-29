import type { EventProperties } from "#/lib/analytics";
import type { InteractionKind } from "#/lib/impact";
import { modelInfo, normaliseModelId } from "#/lib/models";

/** Tools offered when logging by hand (src/app/(authed)/log/log-page.tsx). */
export const LOG_TOOLS = [
	"ChatGPT",
	"Claude",
	"Gemini",
	"Copilot",
	"Perplexity",
	"Midjourney",
	"Other",
] as const;

/**
 * Agent apps named in `usage_logged` besides the tools above: what the CLI's
 * hook and the setup prompt (src/lib/agent-setup-prompt.ts) have agents send,
 * and the name used when an agent gives none (DEFAULT_AGENT_TOOL in
 * src/lib/agent-log.ts, not imported because it would bring zod along).
 */
const AGENT_TOOLS = [
	"Claude Code",
	"Codex",
	"Cursor",
	"Gemini CLI",
	"AI agent",
] as const;

/** Every tool analytics may name, by its lower-case name: agents vary in case. */
const KNOWN_TOOLS = new Map<string, string>(
	[...LOG_TOOLS, ...AGENT_TOOLS].map((tool) => [tool.toLowerCase(), tool])
);

/** The release date some model ids end in, as in claude-opus-4-5-20251101 */
const RELEASE_DATE = /-(?:\d{8}|\d{4}-\d{2}-\d{2})$/u;

/**
 * Model ids made only of these words and short version numbers, such as
 * claude-opus-4-5 or gpt-5-codex, and only a few of them. New versions need no change here, while a
 * private codename or anything else someone typed never matches.
 */
const PUBLIC_MODEL =
	/^(?:claude|deepseek|gemini|gpt|grok|llama|mistral|qwen|o\d)(?:-(?:chat|codex|coder|fable|fast|flash|haiku|large|latest|lite|max|medium|mini|nano|opus|preview|pro|small|sonnet|thinking|turbo|[rv]?\d{1,2}|\do)){0,6}$/u;

/** The model as analytics may name it: "other" unless it's a public model. */
const modelProperty = (model: string | null | undefined): string => {
	if (!model) {
		return "none";
	}
	const id = normaliseModelId(model).replace(RELEASE_DATE, "");
	return modelInfo(id) || PUBLIC_MODEL.test(id) ? id : "other";
};

/** The tool as analytics may name it: "other" unless it's on the site's lists. */
const toolProperty = (tool: string | null | undefined): string =>
	tool ? (KNOWN_TOOLS.get(tool.trim().toLowerCase()) ?? "other") : "none";

/** Where usage came in: the Log page, a chat import or an agent. */
export type UsageSource = "form" | "import" | "agent";

/**
 * What the `usage_logged` event says about one entry. Tools outside the
 * site's own lists, and models that aren't public ones, become "other": agents
 * may send any text there, and analytics never carries text someone or
 * something typed. The note is never sent.
 */
export const usageEventProperties = ({
	source,
	tool,
	kind,
	model,
	count,
}: {
	source: UsageSource;
	tool?: string | null;
	kind: InteractionKind;
	model?: string | null;
	count: number;
}): EventProperties => ({
	source,
	kind,
	count,
	tool: toolProperty(tool),
	model: modelProperty(model),
});
