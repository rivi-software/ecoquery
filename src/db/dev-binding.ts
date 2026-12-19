/** Runs the statements of a batch one after another, each answering as it would in a batch. */
const batch = async <T = unknown>(
	statements: D1PreparedStatement[]
): Promise<D1Result<T>[]> => {
	const results: D1Result<T>[] = [];
	for (const statement of statements) {
		// oxlint-disable-next-line no-await-in-loop -- in order, as a batch runs them
		results.push(await statement.all<T>());
	}
	return results;
};

/**
 * A D1 binding that works under `npm run dev`, where the app runs in Node
 * and reaches the local databases through Alchemy's binding proxy. That proxy
 * (alchemy 2.0.0-beta.88) loses prepared statements when they are passed in a
 * list, so every `batch()` fails there, and it can't answer `getBookmark()`
 * at once, as the real binding does.
 *
 * Here a batch runs its statements one after another instead, each with
 * `all()`, which answers in the shape `batch()` would. Unlike a real batch
 * that is not one transaction: fine on a developer's own database, never in
 * production, where src/db/index.ts uses the binding as it is. Sessions hand
 * out no bookmark, as there are no replicas to wait for locally.
 *
 * Delete this once the proxy passes lists of statements through.
 */
export const forNextDev = (database: D1Database): D1Database => ({
	prepare: (query) => database.prepare(query),
	batch,
	exec: (query) => database.exec(query),
	dump: () => database.dump(),
	withSession: (constraintOrBookmark) => {
		const session = database.withSession(constraintOrBookmark);
		return {
			prepare: (query) => session.prepare(query),
			batch,
			getBookmark: () => null,
		};
	},
});
