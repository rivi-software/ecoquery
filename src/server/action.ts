import { unstable_rethrow as rethrowNavigation } from "next/navigation";

import type { ActionResult } from "#/lib/server-error";
import { failed } from "#/lib/server-error";

import { withD1Sessions } from "./d1-sessions";
import { reportServerError } from "./error-reporting";

/**
 * Runs the body of a server action: with its own D1 sessions, and with errors
 * caught, reported if they are bugs, and returned for the page to show
 * (src/lib/server-error.ts). Every exported action goes through this.
 *
 * Next.js refuses calls to server actions from other sites by itself: it
 * compares the request's Origin with its Host.
 */
export const runAction = async <TData>(
	run: () => Promise<TData>
): Promise<ActionResult<TData>> => {
	try {
		return { ok: true, data: await withD1Sessions(run) };
	} catch (error) {
		// Redirects and the like are how Next.js steers a request, not failures.
		rethrowNavigation(error);
		reportServerError(error);
		return failed(error);
	}
};
