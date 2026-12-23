/**
 * Better Auth's session cookie, by every name it can have: with the prefix
 * browsers require for secure cookies on the live site, and without it on
 * localhost. src/lib/session-cookie.test.ts checks these against Better Auth.
 */
const SESSION_COOKIES: ReadonlySet<string> = new Set([
	"__Secure-better-auth.session_token",
	"better-auth.session_token",
	"__Secure-better-auth-session_token",
	"better-auth-session_token",
]);

/**
 * Whether a request carries a session cookie, valid or not. Without one
 * nobody is signed in, so callers can skip Better Auth: loading it is a large
 * part of what a newly started Worker does for its first page, and most
 * visitors have no account. With one, only Better Auth can say whose it is.
 */
export const hasSessionCookie = (headers: Headers): boolean =>
	(headers.get("cookie") ?? "").split(";").some((pair) => {
		const [name = "", value = ""] = pair.split("=", 2);
		return SESSION_COOKIES.has(name.trim()) && value.trim() !== "";
	});
