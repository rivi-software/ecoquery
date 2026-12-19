/**
 * Request header the proxy (src/proxy.ts) sets to the address being asked
 * for, without its query string, which can hold tokens. Server code can't see
 * the address otherwise; error reports use it to say where they happened.
 * The proxy overwrites whatever a client sent under this name.
 */
export const REQUEST_URL_HEADER = "x-ecoquery-url";

/**
 * Request header the proxy sets to the path and query string being asked for,
 * such as `/history?page=2`: where to come back to after signing in.
 */
export const REQUEST_PATH_HEADER = "x-ecoquery-path";
