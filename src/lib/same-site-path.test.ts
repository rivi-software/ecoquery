import { describe, expect, it } from "vitest";

import { sameSitePath } from "./same-site-path";

describe(sameSitePath, () => {
	it("keeps a path on this site, with its query string", () => {
		expect(sameSitePath("/history?page=2", "/dashboard")).toBe(
			"/history?page=2"
		);
	});

	it("falls back when there is no path", () => {
		expect(sameSitePath(undefined, "/dashboard")).toBe("/dashboard");
		expect(sameSitePath("", "/dashboard")).toBe("/dashboard");
	});

	it("refuses addresses of other sites", () => {
		for (const elsewhere of [
			"https://example.com/",
			"//example.com/",
			"/\\example.com/",
			"mailto:someone@example.com",
		]) {
			expect(sameSitePath(elsewhere, "/dashboard")).toBe("/dashboard");
		}
	});

	it("refuses other sites hidden behind characters browsers drop", () => {
		// Browsers remove tabs and line breaks from an address before reading
		// it, so each of these is //example.com/ by the time it is followed.
		for (const elsewhere of [
			"/\t/example.com/",
			"/\n/example.com/",
			"/\r\n/example.com/",
			"/\t\\example.com/",
			"\t//example.com/",
		]) {
			expect(sameSitePath(elsewhere, "/dashboard")).toBe("/dashboard");
		}
	});

	it("keeps the path's hash", () => {
		expect(sameSitePath("/settings#agents", "/dashboard")).toBe(
			"/settings#agents"
		);
	});
});
