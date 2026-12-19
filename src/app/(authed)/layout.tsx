import type { ReactNode } from "react";

import { settingsQuery } from "#/lib/queries";
import { Prefetched } from "#/server/prefetch";
import { requireSessionUser } from "#/server/session";

import { FootprintTabs } from "./footprint-tabs";

/**
 * Around the pages only signed-in people can open: their tabs, and the
 * settings every one of them reads. Each page also checks the session itself
 * (requireSessionUser), since this layout isn't rendered again between them.
 */
const AuthedLayout = async ({ children }: { children: ReactNode }) => {
	const user = await requireSessionUser();
	return (
		<div className="page-wrap pt-6 pb-10">
			<FootprintTabs />
			<Prefetched queries={[settingsQuery(user.id)]}>{children}</Prefetched>
		</div>
	);
};

export default AuthedLayout;
