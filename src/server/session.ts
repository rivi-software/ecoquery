import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { toShard } from "#/db/shard-routing";
import { ExpectedError } from "#/lib/expected-error";
import { REQUEST_PATH_HEADER } from "#/lib/request-url";
import { hasSessionCookie } from "#/lib/session-cookie";

import { cf } from "./cloudflare";
import { withD1Sessions } from "./d1-sessions";
import { RATE_LIMITED_MESSAGE } from "./rate-limit-message";

/*
 * Who is signed in, for pages and server actions. Not a "use server" module:
 * nothing here can be called from the browser.
 */

/** What pages know about the signed-in person. */
export interface SessionUser {
	/** Settings → Privacy: PostHog isn't told who this is */
	analyticsAnonymous: boolean;
	/** When the account was made, sent to PostHog as signed_up_at */
	createdAt: string;
	email: string;
	id: string;
	name: string;
}

export interface Session {
	user: SessionUser;
}

/**
 * Better Auth, loaded when a request first needs it, so pages for visitors
 * who aren't signed in never wait for it (src/lib/session-cookie.ts).
 */
const loadAuth = async () => {
	const { auth } = await import("#/lib/auth");
	return auth();
};

/**
 * The current session, or null when signed out. Looked up once per request,
 * however many layouts and pages ask.
 */
export const getSession = cache(async (): Promise<Session | null> => {
	const requestHeaders = await headers();
	if (!hasSessionCookie(requestHeaders)) {
		return null;
	}
	return await withD1Sessions(async () => {
		const auth = await loadAuth();
		const session = await auth.api.getSession({ headers: requestHeaders });
		if (!session) {
			return null;
		}
		return {
			user: {
				id: session.user.id,
				name: session.user.name,
				email: session.user.email,
				createdAt: session.user.createdAt.toISOString(),
				analyticsAnonymous: session.user.analyticsAnonymous === true,
			},
		};
	});
});

/**
 * The signed-in person, for a page only they can open. Signed-out visitors
 * are sent to the sign-in page, which brings them back here afterwards.
 * Every such page calls this itself: the browser keeps layouts between
 * pages, so a check in the layout alone would only run on the first one.
 */
export const requireSessionUser = async (): Promise<SessionUser> => {
	const session = await getSession();
	if (!session) {
		const requestHeaders = await headers();
		const here = requestHeaders.get(REQUEST_PATH_HEADER) ?? "/dashboard";
		redirect(`/login?${new URLSearchParams({ redirect: here })}`);
	}
	return session.user;
};

/** Sends someone who is signed in already away from the sign-in pages. */
export const redirectSignedIn = async (to: string): Promise<void> => {
	if (await getSession()) {
		redirect(to);
	}
};

/** Whose data a server action reads or writes, and which database holds it. */
export interface ActionUser {
	/** Which database holds this user's usage data (src/db/shards.ts) */
	shard: number;
	userId: string;
}

/**
 * The signed-in user, for a server action. Throws for signed-out callers.
 *
 * Reads answer from the signed session cookie, which can be up to five
 * minutes old (src/lib/auth.ts). `current` looks the session up in the
 * database instead, so a session ended elsewhere (signed out on another
 * device, or by a password reset) can no longer change anything.
 */
export const requireUser = async ({
	current = false,
}: { current?: boolean } = {}): Promise<ActionUser> => {
	const requestHeaders = await headers();
	const auth = await loadAuth();
	const session = await auth.api.getSession({
		headers: requestHeaders,
		query: { disableCookieCache: current },
	});
	if (!session) {
		throw new ExpectedError("Unauthorized");
	}
	return { userId: session.user.id, shard: toShard(session.user.shard) };
};

/*
 * Rate limits outside of sign-in. Auth endpoints have their own stricter,
 * D1-backed limits in src/lib/auth.ts. These use Cloudflare's rate-limit
 * bindings (alchemy.run.ts), which count per location and cost no database
 * writes, so they suit high-volume checks. The cap on every request is in
 * src/proxy.ts.
 */

/**
 * For server actions that write: requires a signed-in user whose session is
 * still current in the database, and caps how often they can change data.
 * The message reaches the page's error text.
 */
export const limitWrites = async (): Promise<ActionUser> => {
	const user = await requireUser({ current: true });
	const { success } = await cf().WRITE_LIMITER.limit({ key: user.userId });
	if (!success) {
		throw new ExpectedError(RATE_LIMITED_MESSAGE);
	}
	return user;
};

/** The visitor's IP address. Only Cloudflare sets this header, so local requests have none. */
export const visitorIp = async (): Promise<string | undefined> => {
	const requestHeaders = await headers();
	return requestHeaders.get("cf-connecting-ip") ?? undefined;
};

/**
 * For the contact form, which anyone can use and which sends an email each
 * time: caps messages per IP address.
 */
export const limitContactMessages = async (): Promise<void> => {
	const ip = await visitorIp();
	if (!ip) {
		return;
	}
	const { success } = await cf().CONTACT_LIMITER.limit({ key: ip });
	if (!success) {
		throw new ExpectedError(
			"That's a lot of messages at once. Wait a minute and try again."
		);
	}
};
