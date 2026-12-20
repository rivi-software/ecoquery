import { describe, expect, it } from "vitest";

import {
	CONTENT_SECURITY_POLICY,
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

	it("lets pages load code and connect only to this site and Turnstile", () => {
		const policy = new Map(
			CONTENT_SECURITY_POLICY.split("; ").map((directive) => {
				const [name, ...sources] = directive.split(" ");
				return [name, sources];
			})
		);
		expect({
			default: policy.get("default-src"),
			script: policy.get("script-src"),
			connect: policy.get("connect-src"),
			frame: policy.get("frame-src"),
			framedBy: policy.get("frame-ancestors"),
		}).toStrictEqual({
			default: ["'self'"],
			script: [
				"'self'",
				"'unsafe-inline'",
				"https://challenges.cloudflare.com",
			],
			connect: ["'self'"],
			frame: ["https://challenges.cloudflare.com"],
			framedBy: ["'none'"],
		});
		expect(CONTENT_SECURITY_POLICY).not.toContain("unsafe-eval");
	});

	it("loosens the policy only for local development", () => {
		const response = withSecurityHeaders(
			new Response("ok"),
			"http://localhost:3000/",
			true
		);
		const policy = response.headers.get("content-security-policy") ?? "";
		expect(policy).toContain("'unsafe-eval'");
		expect(policy).toContain("connect-src 'self' ws:");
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
