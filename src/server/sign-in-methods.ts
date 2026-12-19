"use server";

import { and, eq, exists, isNotNull } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { db } from "#/db";
import { account } from "#/db/schema";
import { ExpectedError } from "#/lib/expected-error";

import { runAction } from "./action";
import { limitWrites, requireUser } from "./session";

/** How the signed-in user can sign in: with a password, with GitHub, or both. */
export const getSignInMethods = async () =>
	await runAction(async () => {
		const context = await requireUser();
		const rows = await db
			.select({ providerId: account.providerId })
			.from(account)
			.where(eq(account.userId, context.userId));
		const providers = new Set(rows.map((row) => row.providerId));
		return {
			password: providers.has("credential"),
			github: providers.has("github"),
		};
	});

/**
 * Stops GitHub signing in to this account, as long as a password still can,
 * so nobody is locked out. Better Auth's own unlink-account asks for a sign-in
 * from the last day as well; removing the second way in doesn't need that.
 */
export const disconnectGitHub = async () =>
	await runAction(async () => {
		const context = await limitWrites();
		const credential = alias(account, "credential");
		const hasPassword = exists(
			db
				.select({ id: credential.id })
				.from(credential)
				.where(
					and(
						eq(credential.userId, context.userId),
						eq(credential.providerId, "credential"),
						isNotNull(credential.password)
					)
				)
		);
		const removed = await db
			.delete(account)
			.where(
				and(
					eq(account.userId, context.userId),
					eq(account.providerId, "github"),
					hasPassword
				)
			)
			.returning({ id: account.id });
		if (removed.length === 0) {
			throw new ExpectedError(
				"GitHub can only be disconnected while the account has a password, so you can still sign in."
			);
		}
	});
