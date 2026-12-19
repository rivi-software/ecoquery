"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, ViewTransition } from "react";

/*
 * Makes every change of page a view transition, where the browser has the
 * API: the new page arrives with the wipe set in styles.css
 * (`::view-transition-new(root)`) while the header, the tab bar and the
 * receipt hold still or travel.
 *
 * React runs updates like a navigation inside a view transition once the app
 * renders a `<ViewTransition>`, but it takes the page as a whole out of it
 * (`view-transition-name: none` on `<html>`, and an animation holding
 * `::view-transition-group(root)` at opacity 0), leaving only what a
 * `<ViewTransition>` wraps to animate. Wrapping the pages would give each of
 * their sections a cross-fade of its own instead of the wipe.
 *
 * So a change of page is announced on `<html>` before React starts on it
 * (`announcePageChange`, called by src/components/link.tsx), and styles.css
 * keeps the whole page in the transition, and visible, while that is set.
 * Other updates, such as typing in the dataset's filter, announce nothing and
 * change the page without the wipe. So do the browser's back and forward buttons:
 * Next.js puts those pages back at once, outside a transition.
 */

const ATTRIBUTE = "data-page-change";

/** Long enough for the slowest page to arrive and its transition to start. */
const GIVE_UP_AFTER_MS = 8000;

/** How long after the new page is in place the browser may still be capturing it. */
const SETTLE_MS = 300;

let clearing: ReturnType<typeof setTimeout> | undefined;

const clearAfter = (ms: number) => {
	clearTimeout(clearing);
	clearing = setTimeout(() => {
		document.documentElement.removeAttribute(ATTRIBUTE);
	}, ms);
};

/**
 * Pages whose address changes while the visitor stays on the same page:
 * the dataset's filters are written to the address as they are chosen.
 */
const SAME_PAGE = new Set(["/data"]);

/** What counts as one page: its path, and what follows the `?` unless that is only a view of the same page. */
const pageOf = (pathname: string, search: string): string =>
	SAME_PAGE.has(pathname) ? pathname : `${pathname}?${search}`;

/** Says the page is about to change to `href`, so the change gets the wipe. A link to the same page says nothing. */
export const announcePageChange = (href: string): void => {
	const next = new URL(href, window.location.href);
	const { pathname, search } = window.location;
	const samePage =
		pageOf(next.pathname, next.search.slice(1)) ===
		pageOf(pathname, search.slice(1));
	if (samePage) {
		return;
	}
	document.documentElement.setAttribute(ATTRIBUTE, "");
	clearAfter(GIVE_UP_AFTER_MS);
};

/** Mounted anew for each page: once it is in place, the announcement has done its work. */
const Arrived = () => {
	useEffect(() => {
		clearAfter(SETTLE_MS);
	}, []);
	return null;
};

/** Rendered once, in the root layout. */
export const PageTransition = () => {
	const page = pageOf(usePathname(), useSearchParams().toString());
	return (
		<>
			<Arrived key={page} />
			{/* React needs one of these somewhere to use view transitions at all. */}
			<ViewTransition>
				<span aria-hidden className="hidden" />
			</ViewTransition>
		</>
	);
};
