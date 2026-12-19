import type { Metadata } from "next";

import { dashboardQuery } from "#/lib/queries";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { Insights } from "./insights-page";

export const metadata: Metadata = { title: "Insights · EcoQuery" };

const InsightsPage = async () => {
	const user = await requireSessionUser();
	return (
		<Prefetched queries={[dashboardQuery(user.id)]}>
			<Insights />
		</Prefetched>
	);
};

export default InsightsPage;
