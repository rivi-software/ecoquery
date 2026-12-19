import { ExpectedError } from "#/lib/expected-error";

/*
 * How errors cross from server actions to the browser. An action never
 * throws to the browser: Next.js would replace the message with a generic one
 * in production, so the page couldn't tell someone to sign in again or to wait
 * out a rate limit. It returns an ActionResult instead (src/server/action.ts),
 * and the browser turns a failed one back into an error with `unwrap`.
 */

/**
 * The browser's copy of an error the server threw. Only the message crosses,
 * never the stack, and the server has already reported the original.
 */
export class ServerError extends Error {
	// A literal, not the class name, which minifying may change.
	override name = "ServerError";
}

/** What a server action sends back: its data, or what to tell the person. */
export type ActionResult<TData> =
	| { data: TData; ok: true }
	| { message: string; ok: false };

/** The data a server action answers with when it works. */
export type ActionData<TAction extends (...args: never[]) => unknown> =
	Awaited<ReturnType<TAction>> extends ActionResult<infer TData>
		? TData
		: never;

/** Shown for errors that are bugs, whose own message could say too much. */
export const UNEXPECTED_MESSAGE =
	"Something went wrong on our side. Try again in a moment.";

/**
 * The result for an action that threw. Errors meant for the person
 * (ExpectedError) keep their message; anything else is a bug, and only says
 * that something went wrong.
 */
export const failed = (error: unknown): ActionResult<never> => ({
	ok: false,
	message: error instanceof ExpectedError ? error.message : UNEXPECTED_MESSAGE,
});

/**
 * An action's data, or its failure thrown as a ServerError, so queries and
 * mutations handle it like any other error and the browser knows not to
 * report it again.
 */
export const unwrap = <TData>(result: ActionResult<TData>): TData => {
	if (result.ok) {
		return result.data;
	}
	throw new ServerError(result.message);
};

/** Whether a PostHog event is the browser's copy of an error the server reported. */
export const isServerErrorCopy = (event: {
	event: string;
	properties?: Record<string, unknown>;
}): boolean => {
	if (event.event !== "$exception") {
		return false;
	}
	const list = event.properties?.$exception_list;
	return Array.isArray(list) && list[0]?.type === "ServerError";
};
