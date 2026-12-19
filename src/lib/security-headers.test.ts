import { describe, expect, it } from "vitest";

import {
	HSTS,
	SECURITY_HEADERS,
	withSecurityHeaders,
} from "./security-headers";

describe(withSecurityHeaders, () => {
	it("adds every security header to a page", () => {
		const response = withSecurityHeaders(
			new Response("<html></html>", {
				headers: { "content-type": "text/html" },
			}),
			"https://ecoquery.eu/"
		);
		for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
			expect(response.headers.get(name)).toBe(value);
		}
		expect(response.headers.get("strict-transport-security")).toBe(HSTS);
		expect(response.headers.get("content-type")).toBe("text/html");
	});

	it("leaves HSTS off over plain HTTP, such as local development", () => {
		const response = withSecurityHeaders(
			new Response("ok"),
			"http://localhost:3000/"
		);
		expect(response.headers.has("strict-transport-security")).toBeFalsy();
		expect(response.headers.get("x-frame-options")).toBe("DENY");
	});

	it("keeps a header the response set itself", () => {
		const response = withSecurityHeaders(
			new Response("ok", { headers: { "referrer-policy": "no-referrer" } }),
			"https://ecoquery.eu/"
		);
		expect(response.headers.get("referrer-policy")).toBe("no-referrer");
	});

	it("copies a response whose headers can't change, keeping status and body", async () => {
		const redirect = Response.redirect("https://ecoquery.eu/data", 302);
		const response = withSecurityHeaders(redirect, "https://ecoquery.eu/");
		expect(response.status).toBe(302);
		expect(response.headers.get("location")).toBe("https://ecoquery.eu/data");
		expect(response.headers.get("x-content-type-options")).toBe("nosniff");
		await expect(response.text()).resolves.toBe("");
	});
});
