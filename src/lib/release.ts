/*
 * Read when asked rather than when the module loads, so tests can set them.
 * In the browser's code Next.js replaces both with their values at build time.
 */

/** The commit the site was built from, in short form (next.config.ts). */
export const release = (): string => process.env.NEXT_PUBLIC_RELEASE;

/** Under `npm run dev`, where errors show in the terminal and nothing is sent to analytics. */
export const isDev = (): boolean => process.env.NODE_ENV === "development";
