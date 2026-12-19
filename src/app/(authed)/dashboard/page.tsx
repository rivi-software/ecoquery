import type { Metadata } from "next";

import { dashboardQuery } from "#/lib/queries";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { Dashboard } from "./dashboard-page";

export const metadata: Metadata = { title: "My footprint · EcoQuery" };

const DashboardPage = async () => {
	const user = await requireSessionUser();
	return (
		<Prefetched queries={[dashboardQuery(user.id)]}>
			<Dashboard />
		</Prefetched>
	);
};

export default DashboardPage;
