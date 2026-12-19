import type { Instrumentation } from "next";

import { reportServerError } from "#/server/error-reporting";

/**
 * Next.js calls this for every error the server runs into while rendering a
 * page or handling a route: the ones the browser only sees as "something went
 * wrong". They are reported with their real stack (src/server/error-reporting.ts).
 */
export const onRequestError: Instrumentation.onRequestError = (
	error,
	request
) => {
	const headers = new Headers();
	for (const [name, value] of Object.entries(request.headers)) {
		if (value !== undefined) {
			headers.set(name, Array.isArray(value) ? value.join(", ") : value);
		}
	}
	reportServerError(error, headers);
};
