import { getCloudflareContext } from "@opennextjs/cloudflare";

/*
 * The Worker's bindings (alchemy.run.ts) and its background work. Only
 * available while a request is being handled, never while a module loads, so
 * read them inside functions.
 */

/** The databases, rate limiters, email and secrets bound to the Worker. */
export const cf = (): CloudflareEnv => getCloudflareContext().env;

/** Keeps the Worker running until `work` settles, after the response has gone. */
export const waitUntil = (work: Promise<unknown>): void => {
	getCloudflareContext().ctx.waitUntil(work);
};
