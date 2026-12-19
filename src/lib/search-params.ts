/*
 * Readers for what a page's address carries after the `?`. Next.js hands a
 * page each value as text, or as a list of texts when the name is repeated;
 * these turn them into what the page works with, and never throw.
 */

/** The `searchParams` a page gets from Next.js. */
export type PageSearch = Promise<Record<string, string | string[] | undefined>>;

type Raw = string | string[] | null | undefined;

/** Digits only, and few enough to be a number JavaScript counts exactly */
const PAGE_NUMBER = /^\d{1,9}$/u;

/** The value under a name, or the first when the name is repeated. Only ever text. */
const first = (value: Raw): string | undefined => {
	const one: unknown = Array.isArray(value) ? value[0] : value;
	return typeof one === "string" ? one : undefined;
};

/** A value as text. Missing ones are undefined. */
export const textParam = (value: Raw): string | undefined => first(value);

/** A page number counted from 1. Missing or invalid ones are 1. */
export const pageParam = (value: Raw): number => {
	const text = first(value);
	const page = text && PAGE_NUMBER.test(text) ? Number(text) : 1;
	return Math.max(page, 1);
};

/** One of a fixed set of words. Anything else, missing included, is the fallback. */
export const choiceParam = <T extends string>(
	value: Raw,
	choices: readonly T[],
	fallback: T
): T => {
	const text = first(value);
	return choices.find((choice) => choice === text) ?? fallback;
};

/**
 * An address on this site with what follows the `?` filled in. Values that
 * are undefined or empty are left out.
 */
export const withSearch = (
	path: string,
	search: Record<string, string | number | undefined>
): string => {
	const query = new URLSearchParams();
	for (const [name, value] of Object.entries(search)) {
		if (value !== undefined && value !== "") {
			query.set(name, String(value));
		}
	}
	return query.size > 0 ? `${path}?${query}` : path;
};
