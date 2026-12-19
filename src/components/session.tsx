"use client";

import type { ReactNode } from "react";
import { createContext, use } from "react";

import type { Session, SessionUser } from "#/server/session";

const SessionContext = createContext<Session | null>(null);

/** Hands the session the server looked up (src/app/layout.tsx) to every page. */
export const SessionProvider = ({
	children,
	session,
}: {
	children: ReactNode;
	session: Session | null;
}) => <SessionContext value={session}>{children}</SessionContext>;

/** The current session, or null when signed out. */
export const useSession = (): Session | null => use(SessionContext);

/**
 * The signed-in person, on pages only they can open. Those pages send
 * signed-out visitors to the sign-in page before rendering (src/server/session.ts).
 */
export const useUser = (): SessionUser => {
	const session = useSession();
	if (!session) {
		throw new Error("Unauthorized");
	}
	return session.user;
};
