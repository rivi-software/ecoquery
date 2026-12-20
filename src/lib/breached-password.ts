/**
 * Whether a password is known from data breaches, asked of Have I Been
 * Pwned's Pwned Passwords range API. Only the first five characters of the
 * password's SHA-1 hash leave the server, and the answer lists every hash
 * starting with them, padded with decoys, so the service can't tell which
 * password was checked (k-anonymity).
 * https://haveibeenpwned.com/API/v3#PwnedPasswords
 *
 * Kept free of Workers imports so tests can run it with a stand-in fetch.
 */

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const PREFIX_LENGTH = 5;

/** Long enough for a slow answer, short enough that signing up isn't held up. */
const TIMEOUT_MS = 3000;

/** The message people see when they pick such a password. */
export const BREACHED_PASSWORD_MESSAGE =
	"That password has shown up in data breaches, so attackers try it first. Choose another one.";

export type BreachVerdict = "breached" | "unknown" | "unseen";

const LINE = /\r?\n/u;

const sha1Hex = async (text: string): Promise<string> => {
	const digest = await crypto.subtle.digest(
		"SHA-1",
		new TextEncoder().encode(text)
	);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("")
		.toUpperCase();
};

/**
 * Whether `suffix` is among the range API's lines (`SUFFIX:COUNT`) with a
 * count above zero. Padding lines have a count of zero.
 */
export const listedInRange = (body: string, suffix: string): boolean =>
	body.split(LINE).some((line) => {
		const [lineSuffix, count] = line.trim().split(":");
		return lineSuffix?.toUpperCase() === suffix && Number(count) > 0;
	});

/**
 * "breached" when the password appears in breaches, "unseen" when it
 * doesn't, and "unknown" when the service couldn't be asked. Callers let an
 * unknown password through: an outage there shouldn't stop people signing up.
 */
export const checkBreachedPassword = async (
	password: string,
	fetcher: typeof fetch = fetch
): Promise<BreachVerdict> => {
	try {
		const hash = await sha1Hex(password);
		const response = await fetcher(
			`${RANGE_URL}${hash.slice(0, PREFIX_LENGTH)}`,
			{
				headers: { "add-padding": "true", "user-agent": "EcoQuery" },
				signal: AbortSignal.timeout(TIMEOUT_MS),
			}
		);
		if (!response.ok) {
			return "unknown";
		}
		return listedInRange(await response.text(), hash.slice(PREFIX_LENGTH))
			? "breached"
			: "unseen";
	} catch {
		return "unknown";
	}
};
