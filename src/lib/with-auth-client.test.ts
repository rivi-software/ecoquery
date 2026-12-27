import { beforeEach, describe, expect, it, vi } from "vitest";

import { captureError } from "./analytics";
import { NOT_LOADED_MESSAGE, withAuthClient } from "./with-auth-client";

const updateUser = vi.hoisted(() => vi.fn<() => Promise<unknown>>());

vi.mock(import("./analytics"), () => ({
	captureError: vi.fn<(thrown: unknown) => void>(),
}));
vi.mock(import("./auth-client"), () => ({
	get authClient() {
		return { updateUser } as never;
	},
}));

describe(withAuthClient, () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.resetModules();
	});

	it("answers with what the call answers", async () => {
		const answer = { data: { status: true }, error: null };
		updateUser.mockResolvedValue(answer);

		await expect(
			withAuthClient((client) => client.updateUser({ name: "Ada" }))
		).resolves.toBe(answer);
		expect(captureError).not.toHaveBeenCalled();
	});

	it("leaves a call's own failure to the form", async () => {
		updateUser.mockRejectedValue(new Error("Failed to fetch"));

		await expect(
			withAuthClient((client) => client.updateUser({ name: "Ada" }))
		).rejects.toThrow("Failed to fetch");
		expect(captureError).not.toHaveBeenCalled();
	});

	it("answers with an error to show, and reports it, when the client can't be fetched", async () => {
		vi.doMock(import("./auth-client"), () => {
			throw new Error("Failed to load chunk");
		});
		const call = vi.fn<() => Promise<never>>();

		await expect(withAuthClient(call)).resolves.toStrictEqual({
			data: null,
			error: { message: NOT_LOADED_MESSAGE },
		});
		expect(call).not.toHaveBeenCalled();
		expect(captureError).toHaveBeenCalledOnce();
	});
});
