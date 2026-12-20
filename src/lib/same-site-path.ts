/**
 * A stand-in origin to read paths against. `.invalid` can never be a real
 * site, so a path that resolves anywhere else points at another site.
 */
const HERE = "https://here.invalid";

/**
 * `path` if it is a path on this site, such as `/history?page=2`, otherwise
 * `fallback`. Addresses of other sites are refused. The path is read the way
 * a browser reads it, so the forms browsers turn into another site's address
 * are refused too: `//host`, `/\host`, and those with a tab or line break in
 * them, which browsers drop (`/<tab>/host`). What comes back is the path as
 * read, so nothing later can read it differently.
 */
export const sameSitePath = (
	path: string | undefined,
	fallback: string
): string => {
	if (!path?.startsWith("/")) {
		return fallback;
	}
	const url = URL.parse(path, HERE);
	if (url?.origin !== HERE) {
		return fallback;
	}
	return `${url.pathname}${url.search}${url.hash}`;
};
