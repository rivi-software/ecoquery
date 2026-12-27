import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { Auth } from "#/lib/auth";

/**
 * Better Auth in the browser. No page imports it directly: the sign-in pages
 * and Settings load it when a form is sent (src/lib/with-auth-client.ts), and
 * the header when someone signs out, so it stays out of the code pages start
 * with. The server's extra user fields are only typed here
 * (`import type`), so none of its code reaches the browser.
 */
export const authClient = createAuthClient({
	plugins: [inferAdditionalFields<Auth>()],
});
