"use client";

import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect } from "react";

import { NavigationProvider } from "#/components/link";
import { SessionProvider } from "#/components/session";
import {
	analyticsPerson,
	initAnalytics,
	setPerson,
	track,
} from "#/lib/analytics";
import { takeGitHubSignInEvent } from "#/lib/github-sign-in-event";
import { createQueryClient } from "#/lib/queries";
import type { Session } from "#/server/session";

let browserClient: QueryClient | undefined;

/**
 * The query cache: a new one for each page the server renders, so visitors
 * never share data, and one for the life of the tab in the browser.
 */
const queryClient = (): QueryClient => {
	if (typeof window === "undefined") {
		return createQueryClient();
	}
	browserClient ??= createQueryClient();
	return browserClient;
};

/** Tells analytics who is here, then starts it. */
const useAnalytics = (session: Session | null) => {
	const { id, name, email, createdAt, analyticsAnonymous } =
		session?.user ?? {};
	// Before PostHog starts, so its first pageview is already counted right. In a
	// layout effect because pages run their effects before this parent does: an
	// event a page sends as it opens, like the setup wizard's first step, would
	// otherwise count as a visitor's.
	useLayoutEffect(() => {
		setPerson(
			id && name !== undefined && email && createdAt
				? analyticsPerson({ id, name, email, createdAt, analyticsAnonymous })
				: null
		);
	}, [id, name, email, createdAt, analyticsAnonymous]);
	useEffect(() => {
		initAnalytics();
	}, []);
};

/**
 * A GitHub sign-in comes back marked with its event (src/lib/github-sign-in-event.ts).
 * It is sent once and taken off the address, so reloading doesn't repeat it.
 */
const useGitHubSignInEvent = (signedIn: boolean) => {
	const router = useRouter();
	useEffect(() => {
		const returned = takeGitHubSignInEvent(window.location.href);
		if (!returned) {
			return;
		}
		if (signedIn) {
			track(returned.event, { method: "github" });
		}
		router.replace(returned.rest);
	}, [router, signedIn]);
};

/** Everything pages share in the browser: the session, the query cache and analytics. */
export const Providers = ({
	children,
	session,
}: {
	children: ReactNode;
	session: Session | null;
}) => {
	const client = queryClient();
	const userId = session?.user.id;
	useAnalytics(session);
	useGitHubSignInEvent(Boolean(userId));
	// Once nobody is signed in, forget the last account's data: after signing
	// out, deleting the account, or a session that ended elsewhere.
	useEffect(() => {
		if (!userId) {
			client.clear();
		}
	}, [client, userId]);
	return (
		<QueryClientProvider client={client}>
			<SessionProvider session={session}>
				<NavigationProvider>{children}</NavigationProvider>
			</SessionProvider>
		</QueryClientProvider>
	);
};
