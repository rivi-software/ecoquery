import { useCallback } from "react";

import { setPerson } from "#/lib/analytics";
import { leaveSignedOut } from "#/server/navigation";

/**
 * Runs once the session has ended, by signing out or deleting the account:
 * goes home, with every page looked up again as a signed-out visitor
 * (src/server/navigation.ts). The account's cached data is forgotten once the
 * signed-in pages are gone (src/components/providers.tsx), so none of them
 * fetches again as a signed-out visitor.
 */
export const useAfterSignOut = (): (() => Promise<void>) =>
	useCallback(async () => {
		setPerson(null);
		await leaveSignedOut();
	}, []);
