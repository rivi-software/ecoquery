/**
 * Headers sent with every response the Worker renders (pages, API, MCP), set
 * by the proxy in src/proxy.ts. Static files get `nosniff` from
 * public/_headers instead, since they never reach the Worker.
 */

/** Where Cloudflare Turnstile's script and widget come from (src/components/turnstile.tsx). */
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * The Content-Security-Policy, as an allow-list: pages load scripts, styles,
 * images, fonts and connections from this site only, and Turnstile's script
 * and frame from Cloudflare. PostHog goes through /ingest on this site
 * (src/server/posthog-proxy.ts), so it needs no exception. A script someone
 * manages to inject can't load more code from elsewhere or send what it
 * reads to another site.
 *
 * Inline scripts and styles stay allowed: Next.js writes each page's data
 * into inline scripts, and refusing them would need a nonce per response,
 * which would make every static page render on each request.
 *
 * No other site may frame the pages, and no injected `<base>`, plugin or form
 * can point elsewhere.
 */
const CSP_DIRECTIVES: Readonly<Record<string, readonly string[]>> = {
	"default-src": ["'self'"],
	"script-src": ["'self'", "'unsafe-inline'", TURNSTILE],
	"style-src": ["'self'", "'unsafe-inline'"],
	// The dither patterns in src/styles.css are data: SVGs.
	"img-src": ["'self'", "data:"],
	"font-src": ["'self'"],
	"connect-src": ["'self'"],
	"frame-src": [TURNSTILE],
	// PostHog's session recorder compresses in a worker it makes from a blob.
	"worker-src": ["'self'", "blob:"],
	"frame-ancestors": ["'none'"],
	"base-uri": ["'self'"],
	"object-src": ["'none'"],
	"form-action": ["'self'"],
};

/**
 * What `npm run dev` adds: React's development build evaluates code to
 * rebuild call stacks, and hot reloading talks over a WebSocket.
 */
const DEV_CSP_ADDITIONS: Readonly<Record<string, readonly string[]>> = {
	"script-src": ["'unsafe-eval'"],
	"connect-src": ["ws:"],
};

const serializeCsp = (development: boolean): string =>
	Object.entries(CSP_DIRECTIVES)
		.map(([directive, sources]) => {
			const extra = development ? (DEV_CSP_ADDITIONS[directive] ?? []) : [];
			return [directive, ...sources, ...extra].join(" ");
		})
		.join("; ");

/** The policy served in production. */
export const CONTENT_SECURITY_POLICY = serializeCsp(false);

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
	"content-security-policy": CONTENT_SECURITY_POLICY,
	// Older browsers ignore frame-ancestors; this stops them framing pages too.
	"x-frame-options": "DENY",
	"x-content-type-options": "nosniff",
	"referrer-policy": "strict-origin-when-cross-origin",
	// Pages opened from another site's window (or that open one) can't reach
	// each other through window.opener. Sign-in with GitHub is a redirect, not a
	// popup, so nothing here needs that link.
	"cross-origin-opener-policy": "same-origin",
	// Old Flash and PDF readers may not load cross-domain policy files from here.
	"x-permitted-cross-domain-policies": "none",
	// Browser features the site never uses, off for it and every frame in it.
	"permissions-policy":
		"camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), browsing-topics=()",
};

/**
 * Browsers remember for two years to reach the site over HTTPS only. Without
 * includeSubDomains, so other services on the domain aren't bound by it.
 */
export const HSTS = "max-age=63072000";

/**
 * Adds the security headers to a response, keeping any the response set
 * itself. Returns a copy when its headers can't be changed (a fetched or
 * redirect response). `development` loosens the policy for `npm run dev`.
 */
export const withSecurityHeaders = (
	response: Response,
	requestUrl: string,
	development = false
): Response => {
	const headers: Record<string, string> = { ...SECURITY_HEADERS };
	if (development) {
		headers["content-security-policy"] = serializeCsp(true);
	}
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
