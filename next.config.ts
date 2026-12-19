import { execFileSync } from "node:child_process";

import type { NextConfig } from "next";

const SHORT_SHA_LENGTH = 7;

/**
 * The commit being built, in short form, for analytics events and error
 * reports to say which deploy they came from (src/lib/release.ts). CI names
 * it; a build on a computer asks git.
 */
const release = (): string => {
	try {
		const sha =
			process.env.GITHUB_SHA ??
			execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" });
		return sha.trim().slice(0, SHORT_SHA_LENGTH);
	} catch {
		return "unknown";
	}
};

const config: NextConfig = {
	env: { NEXT_PUBLIC_RELEASE: release() },
	// The x-powered-by header says nothing visitors need.
	poweredByHeader: false,
	// Error reports from the browser point at the code as written.
	productionBrowserSourceMaps: true,
	// PostHog's endpoints end in a slash, and src/proxy.ts forwards them as
	// they are. Next would otherwise redirect them to the address without it.
	skipTrailingSlashRedirect: true,
	// `npm run typecheck` checks types, in CI too.
	typescript: { ignoreBuildErrors: true },
};

export default config;
