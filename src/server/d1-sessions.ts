import { cookies } from "next/headers";

import { hasReadReplicaSessions, runWithReadReplicas } from "#/db/replication";

/**
 * Runs part of a request with its own D1 sessions (src/db/replication.ts), so
 * its reads can come from a nearby replica without being older than the
 * visitor's last write. Server actions and route handlers save the sessions'
 * new bookmarks in cookies. A page being rendered can't set cookies, and has
 * no need to: it only reads.
 *
 * Calls inside another one share its sessions.
 */
export const withD1Sessions = async <TResult>(
	run: () => Promise<TResult>
): Promise<TResult> => {
	if (hasReadReplicaSessions()) {
		return run();
	}
	const jar = await cookies();
	const sent = new Map(jar.getAll().map(({ name, value }) => [name, value]));
	const { bookmarks, result } = await runWithReadReplicas(sent, run);
	for (const { maxAge, name, value } of bookmarks) {
		try {
			jar.set(name, value, {
				httpOnly: true,
				maxAge,
				path: "/",
				sameSite: "lax",
				secure: process.env.NODE_ENV === "production",
			});
		} catch {
			// Rendering a page: cookies can only be read here.
		}
	}
	return result;
};
