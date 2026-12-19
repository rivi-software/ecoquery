/**
 * Headers sent with every response the Worker renders (pages, API, MCP), set
 * by the request middleware in src/start.ts. Static files get `nosniff` from
 * public/_headers instead, since they never reach the Worker.
 *
 * The Content-Security-Policy covers only what can't break the site: no other
 * site may frame its pages, and no injected `<base>`, plugin or form can point
 * elsewhere. It sets no script or style sources: the server-rendered pages,
 * Turnstile and PostHog would need nonces and an allow-list for that.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
	"content-security-policy":
		"frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
	// Older browsers ignore frame-ancestors; this stops them framing pages too.
	"x-frame-options": "DENY",
	"x-content-type-options": "nosniff",
	"referrer-policy": "strict-origin-when-cross-origin",
	"permissions-policy": "camera=(), microphone=(), geolocation=()",
};

/**
 * Browsers remember for two years to reach the site over HTTPS only. Without
 * includeSubDomains, so other services on the domain aren't bound by it.
 */
export const HSTS = "max-age=63072000";

/**
 * Adds the security headers to a response, keeping any the response set
 * itself. Returns a copy when its headers can't be changed (a fetched or
 * redirect response).
 */
export const withSecurityHeaders = (
	response: Response,
	requestUrl: string
): Response => {
	const headers: Record<string, string> = { ...SECURITY_HEADERS };
	if (new URL(requestUrl).protocol === "https:") {
		headers["strict-transport-security"] = HSTS;
	}

	let target = response;
	try {
		// Throws on immutable headers before anything is set.
		target.headers.set("x-content-type-options", "nosniff");
	} catch {
		target = new Response(response.body, response);
	}
	for (const [name, value] of Object.entries(headers)) {
		if (!target.headers.has(name)) {
			target.headers.set(name, value);
		}
	}
	return target;
};
