import { captureError } from "#/lib/analytics";
import type { authClient } from "#/lib/auth-client";

/** Shown when the browser couldn't fetch the auth client. */
export const NOT_LOADED_MESSAGE =
	"Part of this page didn't load. Check your connection and try again, or reload the page.";

/** What a Better Auth call answers with when its code never arrived. */
interface NotLoaded {
	data: null;
	error: { code?: undefined; message: string };
}

/**
 * Makes a Better Auth call, fetching the auth client first. It's a sizeable
 * library that forms need only once someone sends them, so the pages leave it
 * out of the code they start with.
 *
 * When it can't be fetched (a lost connection, or a tab left open since before
 * a deploy), the answer is an `error` like Better Auth's own, so forms show it
 * and can be sent again.
 */
export const withAuthClient = async <TResult>(
	call: (client: typeof authClient) => Promise<TResult>
): Promise<TResult | NotLoaded> => {
	let loaded: { authClient: typeof authClient };
	try {
		loaded = await import("#/lib/auth-client");
	} catch (error) {
		captureError(error);
		return { data: null, error: { message: NOT_LOADED_MESSAGE } };
	}
	return await call(loaded.authClient);
};
