"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { createContext, use, useCallback, useMemo, useTransition } from "react";

import { announcePageChange } from "#/components/page-transition";

/*
 * Moving between pages. Every link and every navigation from code goes
 * through here, so the site knows when a page is on its way: the header shows
 * a strip while it loads (NavProgress in site-header.tsx).
 */

interface Navigation {
	/** Goes to a page on this site. */
	navigate: (href: string, options?: { replace?: boolean }) => void;
	/** Whether a page asked for through `navigate` or a Link is still loading. */
	pending: boolean;
}

const NavigationContext = createContext<Navigation | null>(null);

const useNavigation = (): Navigation => {
	const navigation = use(NavigationContext);
	if (!navigation) {
		throw new Error("NavigationProvider is missing");
	}
	return navigation;
};

export const NavigationProvider = ({ children }: { children: ReactNode }) => {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const navigate = useCallback<Navigation["navigate"]>(
		(href, options) => {
			announcePageChange(href);
			startTransition(() => {
				if (options?.replace) {
					router.replace(href);
				} else {
					router.push(href);
				}
			});
		},
		[router]
	);
	const navigation = useMemo(
		() => ({ navigate, pending }),
		[navigate, pending]
	);
	return <NavigationContext value={navigation}>{children}</NavigationContext>;
};

/** Goes to a page on this site from code, as following a Link would. */
export const useNavigate = (): Navigation["navigate"] =>
	useNavigation().navigate;

/** Whether the next page is still loading. */
export const useNavigationPending = (): boolean => useNavigation().pending;

type LinkProps = Omit<
	ComponentProps<typeof NextLink>,
	"href" | "onNavigate"
> & {
	/** A page on this site, such as `/history?page=2` or `/settings#agents` */
	href: string;
};

/**
 * A link to a page on this site. Next.js's own, which loads the page ahead
 * of the click, with the navigation itself run through `navigate`.
 */
export const Link = ({ href, replace, ...props }: LinkProps) => {
	const { navigate } = useNavigation();
	const onNavigate = useCallback(
		(event: { preventDefault: () => void }) => {
			event.preventDefault();
			navigate(href, { replace });
		},
		[href, navigate, replace]
	);
	return (
		<NextLink
			href={href}
			onNavigate={onNavigate}
			replace={replace}
			{...props}
		/>
	);
};
