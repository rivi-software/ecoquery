import type { Metadata } from "next";

import { apiTokensQuery, signInMethodsQuery } from "#/lib/queries";
import type { PageSearch } from "#/lib/search-params";
import { textParam } from "#/lib/search-params";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { Settings } from "./settings-page";

export const metadata: Metadata = { title: "Settings · EcoQuery" };

const SettingsPage = async ({ searchParams }: { searchParams: PageSearch }) => {
	const user = await requireSessionUser();
	const search = await searchParams;
	return (
		<Prefetched
			queries={[apiTokensQuery(user.id), signInMethodsQuery(user.id)]}
		>
			<Settings
				error={textParam(search.error)}
				next={
					textParam(search.next) === "delete-account"
						? "delete-account"
						: undefined
				}
			/>
		</Prefetched>
	);
};

export default SettingsPage;
