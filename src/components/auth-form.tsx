"use client";

import { useCallback, useState } from "react";

import {
	AuthLayout,
	ForgotPasswordLink,
	FormAlert,
} from "#/components/auth-layout";
import { GitHubButton, useLeaveForGitHub } from "#/components/github-button";
import { Link } from "#/components/link";
import { PasswordField } from "#/components/password-field";
import { analyticsPerson, setPerson, track } from "#/lib/analytics";
import { githubErrorMessage } from "#/lib/github-errors";
import { withGitHubSignInEvent } from "#/lib/github-sign-in-event";
import { OPERATOR } from "#/lib/site";
import { withAuthClient } from "#/lib/with-auth-client";
import { enterAs } from "#/server/navigation";

const SUBMIT_LABEL = {
	signin: { idle: "Sign in", pending: "Signing in…" },
	signup: { idle: "Create account", pending: "Creating account…" },
} as const;

const DEFAULT_REDIRECT = "/dashboard";

/** This page's address, for GitHub to send the browser back to when it fails. */
const pageFor = (mode: "signin" | "signup", redirectTo: string): string => {
	if (mode === "signup") {
		return "/signup";
	}
	return redirectTo === DEFAULT_REDIRECT
		? "/login"
		: `/login?${new URLSearchParams({ redirect: redirectTo })}`;
};

/** Signs in or up with GitHub. New accounts start in the setup wizard. */
const GitHubSignIn = ({
	errorCode,
	mode,
	redirectTo,
}: {
	errorCode?: string;
	mode: "signin" | "signup";
	redirectTo: string;
}) => {
	const start = useCallback(
		() =>
			withAuthClient((client) =>
				client.signIn.social({
					provider: "github",
					// Someone who has an account already and signs up again with
					// GitHub is only signing in, so isn't sent to the wizard. Each
					// address says which event the page sends (the root route).
					callbackURL: withGitHubSignInEvent(
						mode === "signup" ? DEFAULT_REDIRECT : redirectTo,
						"signed_in"
					),
					newUserCallbackURL: withGitHubSignInEvent("/welcome", "signed_up"),
					errorCallbackURL: pageFor(mode, redirectTo),
				})
			),
		[mode, redirectTo]
	);
	const { error, leave, pending } = useLeaveForGitHub(
		start,
		githubErrorMessage(errorCode)
	);

	return (
		<div className="grid gap-4">
			<GitHubButton
				className="btn-secondary auth-submit mt-0"
				onClick={leave}
				pending={pending}
			>
				Continue with GitHub
			</GitHubButton>
			{error ? <FormAlert>{error}</FormAlert> : null}
		</div>
	);
};

export const AuthForm = ({
	githubError,
	mode,
	redirectTo = DEFAULT_REDIRECT,
}: {
	/** The `error` GitHub sign-in came back with */
	githubError?: string;
	mode: "signin" | "signup";
	redirectTo?: string;
}) => {
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);
	const isSignup = mode === "signup";

	const onSubmit = useCallback(
		async (e: React.FormEvent<HTMLFormElement>) => {
			e.preventDefault();
			const form = new FormData(e.currentTarget);
			const email = String(form.get("email"));
			const password = String(form.get("password"));
			setPending(true);
			setError(null);

			const { data, error: authError } = await withAuthClient((client) =>
				mode === "signup"
					? client.signUp.email({
							email,
							password,
							name: String(form.get("name")),
						})
					: client.signIn.email({ email, password })
			);

			setPending(false);
			if (authError) {
				setError(authError.message ?? "Something went wrong");
				return;
			}
			setPerson(data ? analyticsPerson(data.user) : null);
			track(mode === "signup" ? "signed_up" : "signed_in", { method: "email" });
			// Goes there as the person who just signed in: the header and every
			// page are looked up again on the way (src/server/navigation.ts).
			// Refreshing this page instead would run its own "signed in already"
			// redirect to /dashboard, whatever `redirectTo` says.
			await enterAs(redirectTo);
		},
		[mode, redirectTo]
	);

	return (
		<AuthLayout
			footer={
				isSignup ? (
					<>
						Have an account?{" "}
						<Link className="link" href="/login">
							Sign in
						</Link>
					</>
				) : (
					<>
						New here?{" "}
						<Link className="link" href="/signup">
							Create an account
						</Link>
					</>
				)
			}
			intro={
				<>
					<p className="m-0">
						{isSignup ? (
							<>
								{OPERATOR.name}, which runs EcoQuery, keeps your logged usage
								and imports in your account. It stores counts, never the text of
								your chats.{" "}
								<Link className="link text-ink" href="/privacy">
									What is stored
								</Link>
							</>
						) : (
							"Continue with GitHub, or use the email and password you signed up with."
						)}
					</p>
					{/* On both pages, above both buttons: GitHub on the sign-in page also opens new accounts */}
					<p className="mt-3 mb-0">
						By continuing, you accept the{" "}
						<Link className="link text-ink" href="/terms">
							terms of service
						</Link>
						.
					</p>
				</>
			}
			kicker={isSignup ? "New account" : "Welcome back"}
			title={isSignup ? "Create an account" : "Sign in"}
		>
			<GitHubSignIn
				errorCode={githubError}
				mode={mode}
				redirectTo={redirectTo}
			/>
			<p className="auth-or">or with email</p>
			<form className="grid gap-5" method="post" onSubmit={onSubmit}>
				{isSignup && (
					<label className="field">
						Name
						<input autoComplete="name" name="name" required />
					</label>
				)}
				<label className="field">
					Email
					<input autoComplete="email" name="email" required type="email" />
				</label>
				<PasswordField
					action={isSignup ? undefined : <ForgotPasswordLink />}
					autoComplete={isSignup ? "new-password" : "current-password"}
					hint={isSignup ? "8 characters or more" : undefined}
				/>
				{Boolean(error) && <FormAlert>{error}</FormAlert>}
				<button
					className="btn-primary auth-submit"
					disabled={pending}
					type="submit"
				>
					{SUBMIT_LABEL[mode][pending ? "pending" : "idle"]}
				</button>
			</form>
		</AuthLayout>
	);
};
