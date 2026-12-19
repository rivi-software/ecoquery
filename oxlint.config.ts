import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import drizzle from "ultracite/oxlint/drizzle";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";
import tanstack from "ultracite/oxlint/tanstack";
import vitest from "ultracite/oxlint/vitest";

export default defineConfig({
	env: core.env,
	extends: [core, react, next, tanstack, vitest, drizzle],
	ignorePatterns: [
		...core.ignorePatterns,
		"**/artifacts",
		"**/drizzle",
		"**/.drizzle",
	],
	overrides: [
		{
			// Effect's `useSync` reads a service; it is not a React hook.
			files: ["alchemy.run.ts"],
			rules: { "react-hooks/rules-of-hooks": "off" },
		},
		{
			// Drawn by satori into PNG files, not shown on a page.
			files: ["scripts/**"],
			rules: { "nextjs/no-img-element": "off" },
		},
	],
	rules: {
		// Pages are linked with the site's own Link (src/components/link.tsx).
		// A plain <a> is for the downloads, which must not load as pages.
		"nextjs/no-html-link-for-pages": "off",
		"jsx-a11y/label-has-associated-control": [
			"error",
			{
				controlComponents: [
					"Input",
					"Select",
					"Textarea",
					"Checkbox",
					"Radio",
					"Slider",
				],
				depth: 3,
				labelComponents: ["Label"],
			},
		],
	},
});
