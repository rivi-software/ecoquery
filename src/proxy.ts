import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { REQUEST_PATH_HEADER, REQUEST_URL_HEADER } from "#/lib/request-url";
import { withSecurityHeaders } from "#/lib/security-headers";
import { cf } from "#/server/cloudflare";
import { reportServerError } from "#/server/error-reporting";
import { forwardToPostHog, POSTHOG_PROXY_PREFIX } from "#/server/posthog-proxy";
import { RATE_LIMITED_MESSAGE } from "#/server/rate-limit-message";

/*
 * Runs before every request the Worker handles: pages, server actions, the
 * API, MCP and sign-in. In order: send other hostnames to the canonical one,
 * cap requests per IP address, forward analytics to PostHog, then hand over
 * to the app. Every response it returns or passes on gets the security headers.
 */

/** The hostname the site is served from. */
const CANONICAL_HOST = "ecoquery.eu";

/**
 * Hostnames that should send visitors to the canonical one: the www form and
 * the .nl domain. Anything else (localhost, preview URLs) is left alone.
 */
const REDIRECTED_HOSTS = new Set([
	"www.ecoquery.eu",
	"ecoquery.nl",
	"www.ecoquery.nl",
]);

const canonicalRedirect = (request: NextRequest): Response | undefined => {
	const url = new URL(request.url);
	if (!REDIRECTED_HOSTS.has(url.hostname)) {
		return undefined;
	}
	url.protocol = "https:";
	url.hostname = CANONICAL_HOST;
	url.port = "";
	return Response.redirect(url.toString(), 301);
};

/**
 * Caps each IP address across every request the Worker handles. Only
 * Cloudflare sets the header, so local requests have none and aren't counted.
 */
const rateLimited = async (
	request: NextRequest
): Promise<Response | undefined> => {
	const ip = request.headers.get("cf-connecting-ip");
	if (!ip) {
		return undefined;
	}
	const { success } = await cf().REQUEST_LIMITER.limit({ key: ip });
	if (success) {
		return undefined;
	}
	return new Response(RATE_LIMITED_MESSAGE, {
		status: 429,
		headers: { "retry-after": "60", "content-type": "text/plain" },
	});
};

/**
 * Hands the request to the app, telling it the address being asked for:
 * server code can't see it otherwise (src/lib/request-url.ts). Set here, so
 * whatever a client sent under these names is replaced.
 */
const continueToApp = (request: NextRequest): Response => {
	const { origin, pathname, searchParams } = request.nextUrl;
	const query = new URLSearchParams(searchParams);
	// Next.js adds this to its own requests for a page's data.
	query.delete("_rsc");
	const search = query.size > 0 ? `?${query}` : "";
	const headers = new Headers(request.headers);
	headers.set(REQUEST_URL_HEADER, `${origin}${pathname}`);
	headers.set(REQUEST_PATH_HEADER, `${pathname}${search}`);
	return NextResponse.next({ request: { headers } });
};

const respond = async (request: NextRequest): Promise<Response> => {
	const early = canonicalRedirect(request) ?? (await rateLimited(request));
	if (early) {
		return early;
	}
	// Here rather than in a route, which would lose the trailing slashes
	// PostHog's endpoints use.
	if (request.nextUrl.pathname.startsWith(POSTHOG_PROXY_PREFIX)) {
		return forwardToPostHog(request);
	}
	return continueToApp(request);
};

export const proxy = async (request: NextRequest): Promise<Response> => {
	try {
		return withSecurityHeaders(
			await respond(request),
			request.url,
			process.env.NODE_ENV === "development"
		);
	} catch (error) {
		reportServerError(error, request.headers);
		throw error;
	}
};

export const config = {
	// Files Next.js builds are named after their contents and need none of this.
	matcher: ["/((?!_next/static|_next/image).*)"],
};
