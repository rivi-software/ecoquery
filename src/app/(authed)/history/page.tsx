import type { Metadata } from "next";

import { historyQuery } from "#/lib/queries";
import type { PageSearch } from "#/lib/search-params";
import { pageParam, textParam } from "#/lib/search-params";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { History } from "./history-page";

export const metadata: Metadata = { title: "History · EcoQuery" };

const HistoryPage = async ({ searchParams }: { searchParams: PageSearch }) => {
	const user = await requireSessionUser();
	const search = await searchParams;
	// Whatever arrives, the page gets a valid page number.
	const page = pageParam(search.page);
	const tool = textParam(search.tool) || undefined;
	return (
		<Prefetched queries={[historyQuery(user.id, { page, tool })]}>
			<History page={page} tool={tool} />
		</Prefetched>
	);
};

export default HistoryPage;
