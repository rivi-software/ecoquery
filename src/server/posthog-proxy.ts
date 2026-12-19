/** PostHog's EU ingestion host. */
export const POSTHOG_API_HOST = "eu.i.posthog.com";
const ASSET_HOST = "eu-assets.i.posthog.com";
const INGEST_PREFIX = /^\/ingest/u;

/** Path prefix the browser sends PostHog requests to. */
export const POSTHOG_PROXY_PREFIX = "/ingest/";

/**
 * First-party proxy for PostHog (see src/lib/analytics.ts). Forwards
 * /ingest/* to PostHog's EU region without the visitor's cookies. Runs as
 * part of the proxy (src/proxy.ts), not as a route, which would lose the
 * trailing slashes PostHog's endpoints use.
 */
export const forwardToPostHog = async (request: Request): Promise<Response> => {
	const url = new URL(request.url);
	const host = url.pathname.startsWith("/ingest/static/")
		? ASSET_HOST
		: POSTHOG_API_HOST;
	// Set the path on a fixed origin rather than resolving it as a URL: a path
	// like //example.com/ would otherwise replace PostHog's host, turning the
	// proxy into an open one.
	const target = new URL(`https://${host}`);
	target.pathname = url.pathname.replace(INGEST_PREFIX, "");
	target.search = url.search;
	if (target.host !== host) {
		return new Response(null, { status: 400 });
	}

	const headers = new Headers(request.headers);
	headers.delete("cookie");
	headers.set("host", host);
	// Lets PostHog resolve the visitor's country instead of Cloudflare's
	const ip = request.headers.get("cf-connecting-ip");
	if (ip) {
		headers.set("x-forwarded-for", ip);
	}

	const response = await fetch(target, {
		method: request.method,
		headers,
		body: request.method === "GET" ? undefined : await request.arrayBuffer(),
	});
	const out = new Headers(response.headers);
	out.delete("set-cookie");
	// fetch() already decoded the body, so these no longer describe it
	out.delete("content-encoding");
	out.delete("content-length");
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers: out,
	});
};
