"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { AuthLayout, FormAlert } from "#/components/auth-layout";
import { Link } from "#/components/link";
import { PasswordField } from "#/components/password-field";
import { withAuthClient } from "#/lib/with-auth-client";

/** The emailed link lands here with ?token=, or ?error= if it is no longer valid. */
export const ResetPassword = ({
	linkError,
	token,
}: {
	linkError?: string;
	token?: string;
}) => {
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);
	const [done, setDone] = useState(false);

	const onSubmit = useCallback(
		async (e: React.FormEvent<HTMLFormElement>) => {
			e.preventDefault();
			if (!token) {
				return;
			}
			const newPassword = String(new FormData(e.currentTarget).get("password"));
			setPending(true);
			setError(null);
			const { error: resetError } = await withAuthClient((client) =>
				client.resetPassword({
					newPassword,
					token,
				})
			);
			setPending(false);
			if (resetError) {
				setError(
					resetError.message ?? "That link no longer works. Request a new one."
				);
				return;
			}
			setDone(true);
			// The reset signs every session out, this browser's included.
			router.refresh();
		},
		[token, router]
	);

	const broken = !token || linkError;
	let state: "done" | "broken" | "form" = "form";
	if (done) {
		state = "done";
	} else if (broken) {
		state = "broken";
	}

	return (
		<AuthLayout
			footer={
				state === "done" ? undefined : (
					<Link className="link" href="/login">
						Back to sign in
					</Link>
				)
			}
			intro={
				state === "form"
					? "Saving it signs you out everywhere, so you sign in again with the new one."
					: undefined
			}
			kicker="Password reset"
			title={state === "done" ? "Password changed" : "Choose a new password"}
		>
			{state === "done" && (
				<div className="grid gap-6">
					<p className="m-0">
						You have been signed out everywhere. Sign in with the new password.
					</p>
					<Link className="btn-primary auth-submit" href="/login">
						Sign in
					</Link>
				</div>
			)}
			{state === "broken" && (
				<div className="grid gap-6">
					<FormAlert>
						This reset link is missing, already used or more than an hour old.
					</FormAlert>
					<Link className="btn-primary auth-submit" href="/forgot-password">
						Send a new link
					</Link>
				</div>
			)}
			{state === "form" && (
				<form className="grid gap-5" method="post" onSubmit={onSubmit}>
					<PasswordField
						autoComplete="new-password"
						hint="8 characters or more"
						label="New password"
					/>
					{Boolean(error) && <FormAlert>{error}</FormAlert>}
					<button
						className="btn-primary auth-submit"
						disabled={pending}
						type="submit"
					>
						{pending ? "Saving…" : "Save new password"}
					</button>
				</form>
			)}
		</AuthLayout>
	);
};
