import type { WebsiteEnv } from "./alchemy.run.ts";

/*
 * Types the Worker's bindings from the stack that declares them
 * (alchemy.run.ts), so renaming one there is a type error wherever server code
 * reads it through `cf()` (src/server/cloudflare.ts).
 */
declare global {
	// oxlint-disable-next-line typescript/no-empty-interface, typescript/no-empty-object-type -- merges with the interface OpenNext declares
	interface CloudflareEnv extends WebsiteEnv {}

	namespace NodeJS {
		interface ProcessEnv {
			/** Short hash of the commit the build came from, set by next.config.ts. */
			readonly NEXT_PUBLIC_RELEASE: string;
		}
	}
}
