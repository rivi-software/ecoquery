import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { GitHubMark } from "#/components/github-button";
import { Link } from "#/components/link";
import { PageTransition } from "#/components/page-transition";
import { Providers } from "#/components/providers";
import { RecordingsBanner } from "#/components/recordings-banner";
import { SiteHeader } from "#/components/site-header";
import { OPERATOR, SITE_METADATA, SOURCE_REPO } from "#/lib/site";
import { getSession } from "#/server/session";

import { FONT_CLASSES } from "./fonts";

import "../styles.css";

/**
 * Runs before first paint: marks the first page of a browser session so the
 * arrival animation plays once.
 */
const HEAD_SCRIPT =
	'try{if(!sessionStorage.getItem("eq-seen")){sessionStorage.setItem("eq-seen","1");document.documentElement.classList.add("first-visit")}}catch(e){}';

/** Every page sets its own title; these are the tags they all share. */
export const metadata: Metadata = SITE_METADATA;

export const viewport: Viewport = { themeColor: "#f1efe4" };

const Footer = () => (
	<footer className="border-t-2">
		<div className="page-wrap caption flex flex-wrap justify-between gap-x-8 gap-y-2 py-4 pb-12">
			<span className="flex flex-col gap-y-2">
				<span>EcoQuery · Estimates, not measurements</span>
				<span>
					Created and operated by{" "}
					<a className="link" href={OPERATOR.url} rel="noopener">
						{OPERATOR.name}
					</a>{" "}
					· © {OPERATOR.since}
				</span>
			</span>
			<span className="flex flex-wrap gap-x-6 gap-y-2">
				<Link className="link" href="/contact">
					Contact
				</Link>
				<Link className="link" href="/privacy">
					Privacy
				</Link>
				<Link className="link" href="/terms">
					Terms
				</Link>
				<a className="link" href={SOURCE_REPO.url} rel="noopener">
					<GitHubMark className="mr-1.5 inline size-3.5 align-[-3px]" />
					Source code
				</a>
				<Link className="link" href="/methodology">
					Assumptions and sources →
				</Link>
			</span>
		</div>
	</footer>
);

/**
 * The page around every page: the header, the footer and what pages share in
 * the browser. Looks up who is signed in, which every page shows in the header.
 */
const RootLayout = async ({ children }: { children: ReactNode }) => {
	const session = await getSession();
	return (
		<html
			className={FONT_CLASSES}
			// Jumps between pages are instant; smooth scrolling is for links within one
			data-scroll-behavior="smooth"
			lang="en"
			suppressHydrationWarning
		>
			<head>
				<script
					// oxlint-disable-next-line react/no-danger -- fixed string, no user input
					dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }}
				/>
			</head>
			<body>
				<Providers session={session}>
					<div className="flex min-h-screen flex-col">
						<SiteHeader user={session?.user ?? null} />
						<main className="flex-1" id="main">
							{children}
						</main>
						<PageTransition />
						<RecordingsBanner />
						<Footer />
					</div>
				</Providers>
			</body>
		</html>
	);
};

export default RootLayout;
