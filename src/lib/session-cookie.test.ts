import { getSessionCookie } from "better-auth/cookies";
import { describe, expect, it } from "vitest";

import { hasSessionCookie } from "./session-cookie";

describe("session cookie check", () => {
	it.each([
		["better-auth.session_token=abc.def", true],
		["__Secure-better-auth.session_token=abc.def%3D", true],
		["better-auth-session_token=abc", true],
		["__Secure-better-auth-session_token=abc", true],
		["d1-bookmark=1; __Secure-better-auth.session_token=abc; a=b", true],
		["d1-bookmark=1;better-auth.session_token=abc", true],
		["better-auth.session_token=", false],
		["better-auth.session_data=abc", false],
		["not-better-auth.session_token=abc", false],
		["note=better-auth.session_token", false],
		["d1-bookmark=1", false],
		["", false],
	])("answers as Better Auth does for %j", (cookie, expected) => {
		const headers = new Headers({ cookie });
		expect(hasSessionCookie(headers)).toBe(expected);
		expect(Boolean(getSessionCookie(headers))).toBe(expected);
	});

	it("finds none in a request without cookies", () => {
		expect(hasSessionCookie(new Headers())).toBeFalsy();
	});
});
