import { withD1Sessions } from "./d1-sessions";
import { reportServerError } from "./error-reporting";

type Handler = (request: Request) => Response | Promise<Response>;

/**
 * Wraps a route handler that reads or writes data (the API, MCP, sign-in):
 * gives the request its own D1 sessions, and reports errors that escape it
 * before letting them through.
 */
export const route =
	(handle: Handler): ((request: Request) => Promise<Response>) =>
	async (request) => {
		try {
			return await withD1Sessions(async () => await handle(request));
		} catch (error) {
			reportServerError(error, request.headers);
			throw error;
		}
	};
