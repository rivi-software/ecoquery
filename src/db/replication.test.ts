import { describe, expect, it } from "vitest";

import {
	hasReadReplicaSessions,
	runWithReadReplicas,
	withReadReplicas,
} from "./replication";

const COOKIE = "d1-bookmark";
const START = "00000001-00000002-00000003-aaaa";
const AFTER_WRITE = "00000001-00000002-00000009-bbbb";

/** A D1 binding that records how sessions are opened and where queries go. */
const fakeDatabase = (bookmarkAfterQuery: string | null) => {
	const opened: string[] = [];
	const queries: string[] = [];
	const statement = (target: string, query: string) => {
		queries.push(`${target}: ${query}`);
		return {} as D1PreparedStatement;
	};
	const database = {
		prepare: (query: string) => statement("primary", query),
		batch: () => Promise.resolve([]),
		exec: () => Promise.resolve({ count: 0, duration: 0 }),
		dump: () => Promise.resolve(new ArrayBuffer(0)),
		withSession: (constraintOrBookmark = "first-unconstrained") => {
			opened.push(constraintOrBookmark);
			let bookmark: string | null = null;
			return {
				prepare: (query: string) => {
					bookmark = bookmarkAfterQuery;
					return statement("session", query);
				},
				batch: () => Promise.resolve([]),
				getBookmark: () => bookmark,
			};
		},
	} as unknown as D1Database;
	return { database, opened, queries };
};

const cookies = (entries: Record<string, string> = {}) =>
	new Map(Object.entries(entries));

const done = () => Promise.resolve("ok");

describe(withReadReplicas, () => {
	it("starts unconstrained and returns the new bookmark to save", async () => {
		const { database, opened } = fakeDatabase(AFTER_WRITE);
		const replicated = withReadReplicas(database, COOKIE);

		const { bookmarks, result } = await runWithReadReplicas(cookies(), () => {
			replicated.prepare("select 1");
			return done();
		});

		expect(result).toBe("ok");
		expect(opened).toStrictEqual(["first-unconstrained"]);
		expect(bookmarks).toStrictEqual([
			{ name: COOKIE, value: AFTER_WRITE, maxAge: 3600 },
		]);
	});

	it("continues from the bookmark the request carries", async () => {
		const { database, opened } = fakeDatabase(START);
		const replicated = withReadReplicas(database, COOKIE);

		const { bookmarks } = await runWithReadReplicas(
			cookies({ other: "1", [COOKIE]: START }),
			() => {
				replicated.prepare("select 1");
				return done();
			}
		);

		expect(opened).toStrictEqual([START]);
		// Unchanged bookmark: nothing to send back.
		expect(bookmarks).toStrictEqual([]);
	});

	it("opens one session per request, shared by all its queries", async () => {
		const { database, opened, queries } = fakeDatabase(AFTER_WRITE);
		const replicated = withReadReplicas(database, COOKIE);

		await runWithReadReplicas(cookies(), () => {
			replicated.prepare("select 1");
			replicated.prepare("select 2");
			return done();
		});

		expect(opened).toHaveLength(1);
		expect(queries).toStrictEqual(["session: select 1", "session: select 2"]);
	});

	it("ignores a cookie that isn't a bookmark", async () => {
		const { database, opened } = fakeDatabase(null);
		const replicated = withReadReplicas(database, COOKIE);

		await runWithReadReplicas(cookies({ [COOKIE]: "<script>" }), () => {
			replicated.prepare("select 1");
			return done();
		});

		expect(opened).toStrictEqual(["first-unconstrained"]);
	});

	it("returns no bookmark when the request never queries", async () => {
		const { database, opened } = fakeDatabase(AFTER_WRITE);
		withReadReplicas(database, COOKIE);

		const { bookmarks } = await runWithReadReplicas(cookies(), done);

		expect(opened).toStrictEqual([]);
		expect(bookmarks).toStrictEqual([]);
	});

	it("knows when it is inside a request's sessions", async () => {
		expect(hasReadReplicaSessions()).toBeFalsy();

		const { result } = await runWithReadReplicas(cookies(), () =>
			Promise.resolve(hasReadReplicaSessions())
		);

		expect(result).toBeTruthy();
	});

	it("sends queries outside a request to the primary", () => {
		const { database, opened, queries } = fakeDatabase(AFTER_WRITE);
		withReadReplicas(database, COOKIE).prepare("select 1");

		expect(opened).toStrictEqual([]);
		expect(queries).toStrictEqual(["primary: select 1"]);
	});
});
