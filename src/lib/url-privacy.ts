const ABSOLUTE_URL = /^https?:\/\//u;

/**
 * A URL without its query string, which can carry secrets such as the token
 * in a password-reset link. Anything that isn't an absolute URL is unchanged.
 */
export const withoutQuery = (value: string): string => {
	if (!ABSOLUTE_URL.test(value)) {
		return value;
	}
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return value;
	}
	if (!url.search) {
		return value;
	}
	url.search = "";
	return url.toString();
};

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

/**
 * Puts what was under one key under another. Lists are joined, so heatmap
 * clicks on `/data?q=a` and `/data?q=b` all count for `/data`.
 */
const renameKey = (
	properties: Record<string, unknown>,
	from: string,
	to: string
): void => {
	const moved = properties[from];
	const present = properties[to];
	Reflect.deleteProperty(properties, from);
	if (Array.isArray(present) && Array.isArray(moved)) {
		present.push(...moved);
	} else {
		properties[to] = moved;
	}
};

/**
 * Removes the query string from every URL in a set of analytics properties,
 * however deeply nested, in place. That includes URLs used as keys: heatmap
 * data is a list of clicks per page address.
 */
export const stripQueryStrings = (
	properties: Record<string, unknown>
): void => {
	for (const [key, value] of Object.entries(properties)) {
		if (typeof value === "string") {
			properties[key] = withoutQuery(value);
		} else if (isObject(value)) {
			stripQueryStrings(value);
		}
		const cleanKey = withoutQuery(key);
		if (cleanKey !== key) {
			renameKey(properties, key, cleanKey);
		}
	}
};
