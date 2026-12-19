import { auth } from "#/lib/auth";
import { route } from "#/server/route";

/** Better Auth's own endpoints: sign-in, sign-up, sign-out, password resets and GitHub's callback. */
const handle = route((request) => auth().handler(request));

export { handle as GET, handle as POST };
