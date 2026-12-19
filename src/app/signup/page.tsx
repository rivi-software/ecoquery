import type { Metadata } from "next";

import { AuthForm } from "#/components/auth-form";
import type { PageSearch } from "#/lib/search-params";
import { textParam } from "#/lib/search-params";
import { unlisted } from "#/lib/site";
import { redirectSignedIn } from "#/server/session";

export const metadata: Metadata = unlisted("Create account · EcoQuery");

const Signup = async ({ searchParams }: { searchParams: PageSearch }) => {
	await redirectSignedIn("/dashboard");
	const search = await searchParams;
	// `error` is set when signing up with GitHub didn't work
	return <AuthForm githubError={textParam(search.error)} mode="signup" />;
};

export default Signup;
