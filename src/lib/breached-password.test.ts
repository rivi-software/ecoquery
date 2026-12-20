import { describe, expect, it } from "vitest";

import { checkBreachedPassword, listedInRange } from "./breached-password";

/** SHA-1 of "password", split where the range API splits it. */
const PREFIX = "5BAA6";
const SUFFIX = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";

const answering =
	(body: string, status = 200, seen: string[] = []): typeof fetch =>
	(input) => {
		seen.push(String(input));
		return Promise.resolve(new Response(body, { status }));
	};

describe(listedInRange, () => {
	it("finds the suffix with a count", () => {
		expect(
			listedInRange(`0018A45C:1\r\n${SUFFIX}:52256179\r\n`, SUFFIX)
		).toBeTruthy();
	});

	it("ignores padding lines, which have a count of zero", () => {
		expect(listedInRange(`${SUFFIX}:0\r\n`, SUFFIX)).toBeFalsy();
	});

	it("compares without regard to case", () => {
		expect(listedInRange(`${SUFFIX.toLowerCase()}:3`, SUFFIX)).toBeTruthy();
	});
});

describe(checkBreachedPassword, () => {
	it("sends only the first five characters of the hash", async () => {
		const seen: string[] = [];
		await checkBreachedPassword("password", answering("", 200, seen));
		expect(seen).toStrictEqual([
			`https://api.pwnedpasswords.com/range/${PREFIX}`,
		]);
	});

	it("says breached when the range lists the password", async () => {
		await expect(
			checkBreachedPassword("password", answering(`${SUFFIX}:10`))
		).resolves.toBe("breached");
	});

	it("says unseen when it doesn't", async () => {
		await expect(
			checkBreachedPassword("password", answering("0018A45C:1"))
		).resolves.toBe("unseen");
	});

	it("says unknown when the service fails or can't be reached", async () => {
		await expect(
			checkBreachedPassword("password", answering("", 503))
		).resolves.toBe("unknown");
		await expect(
			checkBreachedPassword("password", () =>
				Promise.reject(new Error("offline"))
			)
		).resolves.toBe("unknown");
	});
});
