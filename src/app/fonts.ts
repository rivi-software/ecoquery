import localFont from "next/font/local";

/*
 * The typefaces nearly every page uses. scripts/fonts.mjs makes the files, cut
 * down to what the site uses. Fraunces, which only the homepage sets, and the
 * letters outside these files are declared in src/styles.css, as are the
 * stand-ins that hold each font's room while it downloads.
 *
 * None are preloaded: on a slow phone even one preloaded font competed with
 * the stylesheet and showed the page 90 to 280 ms later.
 *
 * next/font reads these options while building, so they can't be constants.
 * The unicode-range is LATIN in scripts/fonts.mjs.
 */

/** Bricolage Grotesque for running text: every weight from 400 to 800, at normal width. */
const text = localFont({
	adjustFontFallback: false,
	declarations: [
		{
			prop: "unicode-range",
			value:
				"U+0020-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
		},
	],
	display: "swap",
	preload: false,
	src: "../fonts/bricolage-text.woff2",
	variable: "--bricolage-text",
	weight: "400 800",
});

/** Bricolage Grotesque for headings and big figures: weight 800, narrower. */
const display = localFont({
	adjustFontFallback: false,
	declarations: [
		{
			prop: "unicode-range",
			value:
				"U+0020-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
		},
	],
	display: "swap",
	preload: false,
	src: "../fonts/bricolage-display.woff2",
	variable: "--bricolage-display",
	weight: "800",
});

/** Martian Mono for labels, data and buttons: weights 400 to 700, widths 75% to 100%. */
const mono = localFont({
	adjustFontFallback: false,
	declarations: [
		{ prop: "font-stretch", value: "75% 100%" },
		{
			prop: "unicode-range",
			value:
				"U+0020-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
		},
	],
	display: "swap",
	preload: false,
	src: "../fonts/martian-mono.woff2",
	variable: "--martian-mono",
	weight: "400 700",
});

/** Classes for `<html>` that make the fonts available to src/styles.css. */
export const FONT_CLASSES = `${text.variable} ${display.variable} ${mono.variable}`;
