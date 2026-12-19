"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { Link } from "#/components/link";

const tabs = [
	{ to: "/dashboard", label: "Overview" },
	{ to: "/insights", label: "Insights" },
	{ to: "/log", label: "Log usage" },
	{ to: "/history", label: "History" },
	{ to: "/settings", label: "Settings" },
] as const;

/** The tab for a path, or -1 when it has none. */
const tabIndex = (pathname: string) =>
	tabs.findIndex((t) => pathname === t.to || pathname.startsWith(`${t.to}/`));

/** How far from an edge, in px, the current tab is kept, clear of the fade. */
const TAB_EDGE_CLEARANCE = 48;

/**
 * On phones the tabs scroll sideways. This marks the edges past which more
 * tabs are hidden (the stylesheet fades them out there), and keeps the
 * current page's tab in view when it would be off to one side, as it is
 * after following a link to History or Settings.
 */
const useTabsScroll = () => {
	const ref = useRef<HTMLElement>(null);
	const current = tabIndex(usePathname());
	const settled = useRef<boolean>(false);

	useEffect(() => {
		const nav = ref.current;
		if (!nav) {
			return;
		}
		const mark = () => {
			const start = nav.scrollLeft > 1;
			const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
			if (start && end) {
				nav.dataset.more = "both";
			} else if (start || end) {
				nav.dataset.more = start ? "start" : "end";
			} else {
				delete nav.dataset.more;
			}
		};
		mark();
		nav.addEventListener("scroll", mark, { passive: true });
		const resize = new ResizeObserver(mark);
		resize.observe(nav);
		return () => {
			nav.removeEventListener("scroll", mark);
			resize.disconnect();
		};
	}, []);

	// Runs again whenever a different tab becomes current.
	useLayoutEffect(() => {
		const nav = ref.current;
		const tab = nav?.querySelectorAll<HTMLElement>(".tab")[current];
		if (!(nav && tab)) {
			return;
		}
		const bar = nav.getBoundingClientRect();
		const box = tab.getBoundingClientRect();
		let by = 0;
		if (box.left < bar.left + TAB_EDGE_CLEARANCE) {
			by = box.left - bar.left - TAB_EDGE_CLEARANCE;
		} else if (box.right > bar.right - TAB_EDGE_CLEARANCE) {
			by = box.right - bar.right + TAB_EDGE_CLEARANCE;
		}
		if (by !== 0) {
			const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
			nav.scrollBy({
				left: by,
				behavior: settled.current && !still ? "smooth" : "instant",
			});
		}
		settled.current = true;
	}, [current]);

	return ref;
};

/** The signed-in pages' tabs. Their own component, so useTabsScroll starts whenever they appear. */
const Tabs = () => {
	const tabsRef = useTabsScroll();
	const pathname = usePathname();
	return (
		<nav
			aria-label="My footprint"
			className="tabs-bar mb-10 flex gap-6 overflow-x-auto border-b-2 whitespace-nowrap sm:mb-12 sm:gap-7"
			ref={tabsRef}
		>
			{tabs.map((t) => {
				const isActive = pathname === t.to || pathname.startsWith(`${t.to}/`);
				return (
					<Link
						aria-current={isActive ? "page" : undefined}
						className={isActive ? "tab is-active" : "tab"}
						href={t.to}
						key={t.to}
					>
						{t.label}
						{isActive ? <span aria-hidden className="tab-indicator" /> : null}
					</Link>
				);
			})}
		</nav>
	);
};

/**
 * The signed-in pages' tabs. The setup wizard shows its steps where the tabs
 * usually are, so it gets none.
 */
export const FootprintTabs = () => {
	const inSetup = usePathname().startsWith("/welcome");
	return inSetup ? null : <Tabs />;
};
