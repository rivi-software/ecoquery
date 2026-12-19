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
});
