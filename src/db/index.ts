import { drizzle } from "drizzle-orm/d1";

import { lazy } from "#/lib/lazy";
import { isDev } from "#/lib/release";
import { cf } from "#/server/cloudflare";

import { forNextDev } from "./dev-binding.ts";
import { withReadReplicas } from "./replication.ts";
import * as schema from "./schema.ts";

/** A D1 binding as the app uses it. Only `npm run dev` needs a stand-in (./dev-binding.ts). */
export const d1 = (binding: D1Database): D1Database =>
	isDev() ? forNextDev(binding) : binding;

/** Reads may come from a nearby replica; see ./replication.ts. */
export const db = lazy(() =>
	drizzle(withReadReplicas(d1(cf().DB), "d1-bookmark"), { schema })
);

/**
 * The primary database without a read-replica session, for the rare read that
 * must not be behind (src/server/agent.ts).
 */
export const primaryDb = lazy(() => drizzle(d1(cf().DB), { schema }));
