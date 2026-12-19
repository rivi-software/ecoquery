import type { FetchQueryOptions } from "@tanstack/react-query";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { createQueryClient } from "#/lib/queries";

import { withD1Sessions } from "./d1-sessions";

/**
 * Fetches a page's queries on the server and sends their data along with it,
 * so the page renders without waiting and the browser doesn't fetch the same
 * data again (src/lib/queries.ts). The queries share one set of D1 sessions.
 * A query that fails fails the page, which shows the error page.
 */
export const Prefetched = async ({
	children,
	queries,
}: {
	children: ReactNode;
	// oxlint-disable-next-line typescript/no-explicit-any -- each query has its own data and key types
	queries: readonly FetchQueryOptions<any, any, any, any>[];
}) => {
	const client = createQueryClient();
	await withD1Sessions(() =>
		Promise.all(queries.map((query) => client.fetchQuery(query)))
	);
	return (
		<HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>
	);
};
