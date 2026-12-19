import { describe, expect, it } from "vitest";

import { choiceParam, pageParam, textParam, withSearch } from "./search-params";

describe(textParam, () => {
	it("keeps text", () => {
		expect(textParam("/dashboard")).toBe("/dashboard");
		expect(textParam("")).toBe("");
		// Text that looks like a number or a boolean stays text
		expect(textParam("2025")).toBe("2025");
		expect(textParam("true")).toBe("true");
	});

	it("takes the first of a repeated name", () => {
		expect(textParam(["a", "b"])).toBe("a");
	});

	it("is undefined when missing", () => {
		expect(textParam(undefined)).toBeUndefined();
		expect(textParam(null)).toBeUndefined();
		expect(textParam([])).toBeUndefined();
	});
});

describe(pageParam, () => {
	it("keeps whole numbers from 1 up", () => {
		expect(pageParam("1")).toBe(1);
		expect(pageParam("27")).toBe(27);
		expect(pageParam(["3", "9"])).toBe(3);
	});

	it("falls back to the first page", () => {
		for (const invalid of [
			undefined,
			null,
			"",
			"0",
			"-2",
			"1.5",
			"two",
			"1e3",
			" 2",
			"99999999999999999999",
		]) {
			expect(pageParam(invalid)).toBe(1);
		}
	});
});

describe(choiceParam, () => {
	const STEPS = ["agents", "history", "done"] as const;

	it("keeps a listed choice", () => {
		expect(choiceParam("history", STEPS, "agents")).toBe("history");
	});

	it("falls back for anything else", () => {
		expect(choiceParam("nope", STEPS, "agents")).toBe("agents");
		expect(choiceParam(undefined, STEPS, "agents")).toBe("agents");
		expect(choiceParam("", STEPS, "agents")).toBe("agents");
	});
});

describe(withSearch, () => {
	it("adds what is set and leaves out the rest", () => {
		expect(withSearch("/history", { page: 2, tool: "Claude Code" })).toBe(
			"/history?page=2&tool=Claude+Code"
		);
		expect(withSearch("/history", { page: 1, tool: undefined })).toBe(
			"/history?page=1"
		);
		expect(withSearch("/data", { q: "", topic: undefined })).toBe("/data");
	});
});
