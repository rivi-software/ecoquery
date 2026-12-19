import type { Metadata } from "next";

import { WIZARD_STEPS } from "#/lib/onboarding";
import { apiTokensQuery, dashboardQuery } from "#/lib/queries";
import type { PageSearch } from "#/lib/search-params";
import { choiceParam } from "#/lib/search-params";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { Welcome } from "./welcome-page";

export const metadata: Metadata = { title: "Set up · EcoQuery" };

const WelcomePage = async ({ searchParams }: { searchParams: PageSearch }) => {
	const user = await requireSessionUser();
	// Links may leave the step out; anything that isn't one starts at the top.
	const search = await searchParams;
	const step = choiceParam(search.step, WIZARD_STEPS, "agents");
	return (
		<Prefetched queries={[apiTokensQuery(user.id), dashboardQuery(user.id)]}>
			<Welcome step={step} />
		</Prefetched>
	);
};

export default WelcomePage;
