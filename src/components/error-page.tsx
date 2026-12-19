"use client";

import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect } from "react";

import { Link } from "#/components/link";
import { captureError } from "#/lib/analytics";

export const ErrorPage = ({
	error,
	reset,
}: {
	error: Error;
	/** Renders the page again */
	reset: () => void;
}) => {
	const router = useRouter();
	const queryErrorResetBoundary = useQueryErrorResetBoundary();
	const unauthorized =
		error instanceof Error && error.message === "Unauthorized";

	// Asks the server for the page again, then shows it in place of this one.
	const retry = useCallback(() => {
		startTransition(() => {
			router.refresh();
			reset();
		});
	}, [reset, router]);

	useEffect(() => {
		if (!unauthorized) {
			captureError(error);
		}
	}, [error, unauthorized]);

	// Lets a query that failed fetch again on retry, rather than throw its
	// old error straight back.
	useEffect(() => {
		queryErrorResetBoundary.reset();
	}, [queryErrorResetBoundary]);

	return (
		<div className="page-wrap py-28 text-center">
			<h1 className="display mt-4 text-6xl">
				{unauthorized ? <>Please sign in again</> : <>Something went wrong</>}
			</h1>
			<p className="text-ink-soft mx-auto mt-4 max-w-md">
				{unauthorized
					? "Your session has ended."
					: "The page hit an error. Your data is unaffected."}
			</p>
			<div className="mt-8 flex justify-center gap-4">
				{unauthorized ? (
					<Link className="btn-primary" href="/login">
						Sign in
					</Link>
				) : (
					<button className="btn-primary" onClick={retry} type="button">
						Try again
					</button>
				)}
				<Link className="btn-secondary" href="/">
					Back home
				</Link>
			</div>
		</div>
	);
};
