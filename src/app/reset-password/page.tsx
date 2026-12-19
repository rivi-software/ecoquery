import type { Metadata } from "next";

import type { PageSearch } from "#/lib/search-params";
import { textParam } from "#/lib/search-params";
import { unlisted } from "#/lib/site";

import { ResetPassword } from "./reset-password-page";

export const metadata: Metadata = unlisted("Choose a new password · EcoQuery");

const ResetPasswordPage = async ({
	searchParams,
}: {
	searchParams: PageSearch;
}) => {
	const search = await searchParams;
	return (
		<ResetPassword
			linkError={textParam(search.error)}
			token={textParam(search.token)}
		/>
	);
};

export default ResetPasswordPage;
