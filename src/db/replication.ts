import { AsyncLocalStorage } from "node:async_hooks";

/**
 * D1 read replication through the Sessions API.
 *
 * Each request gets its own D1 session per database, so reads can be answered
 * by a nearby replica. Next.js has no one place that wraps a whole request, so
 * the sessions start where the request first reads data: server actions, the
 * API and sign-in routes, and each page's own loading (src/server/d1-sessions.ts). The session's bookmark travels between requests in a
 * cookie, so a visitor's reads are never older than their last write: after
 * saving an entry, the next page shows it even if a replica is a little behind.
 *
 * Without replication enabled on the database, every query goes to the
 * primary and this code changes nothing but the cookie.
 */

/** Bookmarks look like `00000085-0000024c-00004c6d-8e61117bf38d7adb71b934ebbf891683`. */
const BOOKMARK_PATTERN = /^[\da-f-]{1,200}$/iu;

/** A bookmark only matters until replicas catch up, which takes seconds. */
const BOOKMARK_MAX_AGE_SECONDS = 60 * 60;

interface OpenSession {
	session: D1DatabaseSession;
	/** The bookmark the request arrived with, if any */
	startBookmark: string | undefined;
}

interface RequestSessions {
	cookies: ReadonlyMap<string, string>;
	/** Sessions opened so far, by cookie name */
	open: Map<string, OpenSession>;
}

const requestSessions = new AsyncLocalStorage<RequestSessions>();

/**
 * Stands in for a D1 binding. Each query goes through the current request's
 * session, which is opened on first use, so requests that never touch the
 * database get no session and no cookie. Outside one of those, queries go to
 * the primary.
 */
export const withReadReplicas = (
	database: D1Database,
	cookieName: string
): D1Database => {
	const current = (): D1Database | D1DatabaseSession => {
		const store = requestSessions.getStore();
		if (!store) {
			return database;
		}
		const existing = store.open.get(cookieName);
		if (existing) {
			return existing.session;
		}
		const cookie = store.cookies.get(cookieName);
		const startBookmark =
			cookie && BOOKMARK_PATTERN.test(cookie) ? cookie : undefined;
		// Without a bookmark, any replica may answer the first query.
		const session = database.withSession(
			startBookmark ?? "first-unconstrained"
		);
		store.open.set(cookieName, { session, startBookmark });
		return session;
	};

	return {
		prepare: (query) => current().prepare(query),
		batch: (statements) => current().batch(statements),
		exec: (query) => database.exec(query),
		withSession: (constraintOrBookmark) =>
			database.withSession(constraintOrBookmark),
		dump: () => database.dump(),
	};
};

/** A session's latest bookmark, to keep in a cookie for the next request. */
export interface BookmarkCookie {
	/** Seconds the browser keeps it */
	maxAge: number;
	name: string;
	value: string;
}

const newBookmarks = (store: RequestSessions): BookmarkCookie[] => {
	const bookmarks: BookmarkCookie[] = [];
	for (const [name, { session, startBookmark }] of store.open) {
		const bookmark = session.getBookmark();
		if (bookmark && bookmark !== startBookmark) {
			bookmarks.push({
				name,
				value: bookmark,
				maxAge: BOOKMARK_MAX_AGE_SECONDS,
			});
		}
	}
	return bookmarks;
};

/** Whether the code running now is already inside `runWithReadReplicas`. */
export const hasReadReplicaSessions = (): boolean =>
	requestSessions.getStore() !== undefined;

/**
 * Runs part of a request with its own D1 sessions, starting from the
 * bookmarks in the request's cookies, and returns each session's latest
 * bookmark for the caller to save in a cookie. A bookmark that didn't move
 * isn't returned.
 */
export const runWithReadReplicas = async <TResult>(
	cookies: ReadonlyMap<string, string>,
	handle: () => Promise<TResult>
): Promise<{ bookmarks: BookmarkCookie[]; result: TResult }> => {
	const store: RequestSessions = { cookies, open: new Map() };
	const result = await requestSessions.run(store, handle);
	return { bookmarks: newBookmarks(store), result };
};
