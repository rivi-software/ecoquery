/*
 * Property-based fuzz tests: fast-check throws many random inputs at the code
 * that reads what visitors and agents send, and shrinks any failure to the
 * smallest input that breaks it.
 */
import {
	anything,
	array,
	assert,
	asyncProperty,
	constantFrom,
	json,
	oneof,
	option,
	property,
	string,
	webUrl,
} from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bearerToken, generateToken } from "./lib/api-token";
import { parseMcpBody } from "./lib/mcp";
import { pageParam, queryParam, textParam } from "./lib/search-params";
import { withoutQuery } from "./lib/url-privacy";
import { POSTHOG_API_HOST, forwardToPostHog } from "./server/posthog-proxy";

const POSTHOG_HOSTS = new Set([POSTHOG_API_HOST, "eu-assets.i.posthog.com"]);
const BAD_REQUEST = 400;
const JSON_RPC_PARSE_ERROR = -32_700;
const TOKEN_SHAPE = /^eq_[\w-]{43}$/u;
const WEB_ADDRESS = /^https?:\/\//u;

/** Paths built from the characters that change how a URL parses. */
const trickyPath = array(
	oneof(
		constantFrom(
			"/",
			"//",
			"\\",
			"@",
			":",
			"?",
			"#",
			"%2f",
			"%5c",
			"%40",
			"..",
			".",
			"static/",
			"example.com",
			"127.0.0.1",
			"[::1]",
			" ",
			"\t"
		),
		string({ maxLength: 8 })
	),
	{ maxLength: 12 }
).map((parts) => parts.join(""));

const toRequest = (path: string): Request | undefined => {
	try {
		return new Request(`https://ecoquery.eu/ingest/${path}`);
	} catch {
		// Not a URL a browser could send
		return undefined;
	}
};

describe("PostHog proxy", () => {
	const fetchMock = vi.fn<typeof fetch>();

	beforeEach(() => {
		fetchMock.mockResolvedValue(new Response("ok"));
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(() => {
		fetchMock.mockReset();
		vi.unstubAllGlobals();
	});

	/** Where the proxy sent a request, or "refused" if it answered 400 itself. */
	const destination = async (request: Request): Promise<string> => {
		fetchMock.mockClear();
		const response = await forwardToPostHog(request);
		const [target] = fetchMock.mock.calls[0] ?? [];
		if (target === undefined) {
			return response.status === BAD_REQUEST
				? "refused"
				: `answered ${response.status}`;
		}
		const url = new URL(String(target));
		const safe =
			url.protocol === "https:" &&
			url.username === "" &&
			url.password === "" &&
			POSTHOG_HOSTS.has(url.host);
		return safe ? "PostHog" : url.href;
	};

	it("only ever reaches PostHog, whatever path follows /ingest/", async () => {
		await assert(
			asyncProperty(trickyPath, async (path) => {
				const request = toRequest(path);
				if (!request) {
					return;
				}
				expect(["PostHog", "refused"]).toContain(await destination(request));
			}),
			{ numRuns: 500 }
		);
	});
});

describe("API tokens", () => {
	it("reads only tokens shaped like ours from any Authorization header", () => {
		assert(
			property(option(string(), { nil: null }), (header) => {
				const token = bearerToken(header) ?? "eq_".padEnd(46, "x");
				expect(token).toMatch(TOKEN_SHAPE);
			})
		);
	});

	it("reads back every token it makes, however the scheme is written", () => {
		assert(
			property(
				constantFrom("Bearer", "bearer", "BEARER"),
				constantFrom(" ", "  ", "\t"),
				(scheme, space) => {
					const token = generateToken();
					expect(bearerToken(`${scheme}${space}${token}`)).toBe(token);
				}
			)
		);
	});
});

describe("MCP request bodies", () => {
	it("never throws, and answers anything that isn't JSON with a parse error", () => {
		assert(
			property(oneof(string(), json()), (body) => {
				let expected: unknown;
				try {
					expected = { message: JSON.parse(body) };
				} catch {
					expected = {
						error: { id: null, error: { code: JSON_RPC_PARSE_ERROR } },
					};
				}
				expect(parseMcpBody(body)).toMatchObject(expected as object);
			})
		);
	});
});

describe("analytics URLs", () => {
	it("drops the query string from every web address and keeps the rest", () => {
		assert(
			property(
				webUrl({ withQueryParameters: true, withFragments: true }),
				(value) => {
					const stripped = withoutQuery(value);
					const before = new URL(value);
					const after = new URL(stripped);
					expect(after.search).toBe("");
					expect(after.origin).toBe(before.origin);
					expect(after.pathname).toBe(before.pathname);
					expect(withoutQuery(stripped)).toBe(stripped);
				}
			)
		);
	});

	it("never throws, and leaves text that isn't a web address alone", () => {
		assert(
			property(string(), (value) => {
				const stripped = withoutQuery(value);
				const expected = WEB_ADDRESS.test(value) ? stripped : value;
				expect(stripped).toBe(expected);
			})
		);
	});
});

describe("search parameters", () => {
	it("turns any value into a page number counted from 1", () => {
		assert(
			property(anything(), (value) => {
				const page = pageParam(value);
				expect(Number.isInteger(page)).toBeTruthy();
				expect(page).toBeGreaterThanOrEqual(1);
			})
		);
	});

	it("turns any value into text or nothing", () => {
		assert(
			property(anything(), (value) => {
				for (const read of [textParam, queryParam]) {
					expect(read(value) ?? "").toBeTypeOf("string");
				}
			})
		);
	});
});
