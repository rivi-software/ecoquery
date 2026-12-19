/**
 * `path` if it is a path on this site, such as `/history?page=2`, otherwise
 * `fallback`. Addresses of other sites are refused, including the `//host`
 * and `/\host` forms browsers read as one, so a link to the sign-in page
 * can't send someone elsewhere afterwards.
 */
export const sameSitePath = (
	path: string | undefined,
	fallback: string
): string =>
	path?.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")
		? path
		: fallback;
