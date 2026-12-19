"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { sameSitePath } from "#/lib/same-site-path";

/*
 * Navigations that follow a change of session. The browser keeps the layouts
 * it has already rendered, the header with the account menu among them, so a
 * plain navigation after signing in or out would show the old ones. These
 * make it fetch everything again on the way to the next page.
 */

/** Goes to `to`, a page on this site, as the person who has just signed in. */
// oxlint-disable-next-line require-await -- server actions must be async
export const enterAs = async (to: string): Promise<never> => {
	revalidatePath("/", "layout");
	redirect(sameSitePath(to, "/dashboard"));
};

/** Goes home after signing out or deleting the account. */
// oxlint-disable-next-line require-await -- server actions must be async
export const leaveSignedOut = async (): Promise<never> => {
	revalidatePath("/", "layout");
	redirect("/");
};
