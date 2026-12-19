import { describe, expect, it } from "vitest";

import { ExpectedError, isReportable } from "./expected-error";
import {
	failed,
	isServerErrorCopy,
	ServerError,
	UNEXPECTED_MESSAGE,
	unwrap,
} from "./server-error";

describe("errors crossing from server to browser", () => {
	it("keeps the message of an error meant for the person", () => {
		expect(failed(new ExpectedError("Unauthorized"))).toStrictEqual({
			ok: false,
			message: "Unauthorized",
		});
	});

	it("says only that something went wrong for a bug", () => {
		const sent = failed(new TypeError("D1 went away"));

		expect(sent).toStrictEqual({ ok: false, message: UNEXPECTED_MESSAGE });
		expect(JSON.stringify(sent)).not.toContain("D1");
	});

	it("arrives in the browser as a ServerError with the same message", () => {
		const sent = failed(new ExpectedError("Unauthorized"));

		expect(() => unwrap(sent)).toThrow(ServerError);
		expect(() => unwrap(sent)).toThrow("Unauthorized");
	});

	it("hands over the data of an action that worked", () => {
		expect(unwrap({ ok: true, data: { id: 1 } })).toStrictEqual({ id: 1 });
	});
});

const exception = (type: string) => ({
	event: "$exception",
	properties: { $exception_list: [{ type, value: "boom" }] },
});

describe(isServerErrorCopy, () => {
	it("matches the browser's copy of a server error", () => {
		expect(isServerErrorCopy(exception("ServerError"))).toBeTruthy();
	});

	it("keeps errors the browser threw itself", () => {
		expect(isServerErrorCopy(exception("TypeError"))).toBeFalsy();
		expect(isServerErrorCopy(exception("Error"))).toBeFalsy();
	});

	it("keeps other events and malformed exceptions", () => {
		expect(
			isServerErrorCopy({ event: "$pageview", properties: {} })
		).toBeFalsy();
		expect(isServerErrorCopy({ event: "$exception" })).toBeFalsy();
	});
});

describe(isReportable, () => {
	it("reports unexpected errors", () => {
		expect(isReportable(new Error("boom"))).toBeTruthy();
		expect(isReportable(new TypeError("boom"))).toBeTruthy();
	});

	it("skips expected errors and thrown values that are not errors", () => {
		expect(isReportable(new ExpectedError("Unauthorized"))).toBeFalsy();
		expect(isReportable(new Response(null, { status: 302 }))).toBeFalsy();
		expect(isReportable("boom")).toBeFalsy();
	});
});
