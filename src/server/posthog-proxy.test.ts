import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forwardToPostHog } from "./posthog-proxy";

describe(forwardToPostHog, () => {
	const fetchMock = vi.fn<typeof fetch>();

	beforeEach(() => {
		fetchMock.mockResolvedValue(new Response("ok"));
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(() => {
		fetchMock.mockReset();
		vi.unstubAllGlobals();
	});

	const forwardedUrl = async (path: string): Promise<string> => {
		await forwardToPostHog(new Request(`https://ecoquery.eu${path}`));
		const [target] = fetchMock.mock.calls[0] ?? [];
		return String(target);
	};

	it("forwards events to PostHog's EU host", async () => {
		await expect(forwardedUrl("/ingest/e/?ip=0&ver=1")).resolves.toBe(
			"https://eu.i.posthog.com/e/?ip=0&ver=1"
		);
	});

	it("forwards static assets to PostHog's asset host", async () => {
		await expect(forwardedUrl("/ingest/static/array.js")).resolves.toBe(
			"https://eu-assets.i.posthog.com/static/array.js"
		);
	});

	it.each([
		"/ingest//example.com/",
		"/ingest//example.com/path?x=1",
		"/ingest/\\example.com/",
		"/ingest/%2f%2fexample.com/",
		"/ingest/static//example.com/",
	])("never leaves PostHog's hosts for %s", async (path) => {
		const target = new URL(await forwardedUrl(path));
		expect(["eu.i.posthog.com", "eu-assets.i.posthog.com"]).toContain(
			target.host
		);
	});

	it("does not forward the visitor's cookies", async () => {
		await forwardToPostHog(
			new Request("https://ecoquery.eu/ingest/e/", {
				headers: { cookie: "session=secret" },
			})
		);
		const [, init] = fetchMock.mock.calls[0] ?? [];
		expect(new Headers(init?.headers).has("cookie")).toBeFalsy();
	});
});
