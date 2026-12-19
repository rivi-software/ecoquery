import type { Metadata } from "next";

import { AuthForm } from "#/components/auth-form";
import { sameSitePath } from "#/lib/same-site-path";
import type { PageSearch } from "#/lib/search-params";
import { textParam } from "#/lib/search-params";
import { unlisted } from "#/lib/site";
import { redirectSignedIn } from "#/server/session";

export const metadata: Metadata = unlisted("Sign in · EcoQuery");

const Login = async ({ searchParams }: { searchParams: PageSearch }) => {
	await redirectSignedIn("/dashboard");
	const search = await searchParams;
	return (
		<AuthForm
			// Set when signing in with GitHub didn't work
			githubError={textParam(search.error)}
			mode="signin"
			// Only pages on this site
			redirectTo={sameSitePath(textParam(search.redirect), "/dashboard")}
		/>
	);
};

export default Login;
