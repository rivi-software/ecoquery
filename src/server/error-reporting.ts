import { headers } from "next/headers";

import type { Audience } from "#/lib/audience";
import { requestAudience } from "#/lib/audience";
import { isReportable } from "#/lib/expected-error";
import { POSTHOG_KEY } from "#/lib/posthog-key";
import { isDev, release } from "#/lib/release";
import { REQUEST_URL_HEADER } from "#/lib/request-url";
import { SITE_URL } from "#/lib/site";
import { POSTHOG_API_HOST } from "#/server/posthog-proxy";

import { waitUntil } from "./cloudflare";

/** Errors already sent, so one that passes several hooks is reported once. */
const reported = new WeakSet<Error>();

interface ReportProperties {
	/** The page or endpoint, without the query string, which can hold tokens. */
	$current_url?: string;
	/** Who sent the request, as on the browser's events (src/lib/audience.ts). */
	audience?: Audience;
	/** The commit the Worker was built from, as on the browser's events. */
	release: string;
}

/** The current request's headers, or undefined outside a request. */
const currentHeaders = async (): Promise<Headers | undefined> => {
	try {
		return await headers();
	} catch {
		return undefined;
	}
};

/**
 * What the report says about the request the error happened in, if any.
 * Pass the request's headers where Next.js hands them over; elsewhere they
 * are read from the request being handled.
 */
const reportProperties = async (given?: Headers): Promise<ReportProperties> => {
	const requestHeaders = given ?? (await currentHeaders());
	if (!requestHeaders) {
		// Not inside a request
		return { release: release() };
	}
	return {
		$current_url: requestHeaders.get(REQUEST_URL_HEADER) ?? undefined,
		audience: requestAudience(requestHeaders),
		release: release(),
	};
};

/**
 * Whether an error happened on the live site. Local builds and preview
 * deployments on workers.dev keep theirs out of production's error list, as
 * the browser does (src/lib/analytics.ts). Errors outside a request are
 * reported wherever they happen.
 */
const onLiveSite = ({ $current_url: url }: ReportProperties): boolean =>
	url === undefined || url.startsWith(`${SITE_URL}/`);

/**
 * Reports an error the Worker ran into to PostHog's EU region, with its real
 * stack. Anonymous like the browser's events: no person profile and no IP
 * lookup. Sent after the response through waitUntil, so it never slows a
 * request. Skipped under `npm run dev`, where errors show in the terminal, and
 * off the live site.
 */
export const reportServerError = (
	error: unknown,
	requestHeaders?: Headers
): void => {
	if (!isReportable(error) || reported.has(error)) {
		return;
	}
	reported.add(error);
	if (isDev()) {
		// Server actions catch their errors (src/server/action.ts), so nothing
		// else would show this one.
		console.error(error);
		return;
	}
	// Started now, while the request is still in scope
	const reading = reportProperties(requestHeaders);
	const send = async () => {
		const properties = await reading;
		if (!onLiveSite(properties)) {
			return;
		}
		// Loaded on first use, so requests that go well never run it. The build
		// for Workers: the one for Node.js reads the source file around each line
		// of the stack, which never finishes in a Worker, and the report is lost.
		const { PostHog } = await import("posthog-node/edge");
		// One client per report, as PostHog advises for Workers: nothing is shared
		// between requests, and the event is sent at once instead of batched.
		const posthog = new PostHog(POSTHOG_KEY, {
			host: `https://${POSTHOG_API_HOST}`,
			flushAt: 1,
			flushInterval: 0,
			disableGeoip: true,
		});
		try {
			await posthog.captureExceptionImmediate(error, { properties });
		} finally {
			await posthog.shutdown();
		}
	};
	waitUntil(send());
};
