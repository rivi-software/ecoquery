/**
 * Makes the web fonts in src/fonts/ (`npm run fonts`): the families'
 * variable fonts from Fontsource, cut down to the letters and to the part of
 * each axis the site uses. Letter shapes stay as they were; what goes is the
 * data for shapes no page asks for, which was most of the download.
 *
 * Run it again after changing a FONTS entry or updating a Fontsource package,
 * and commit the result. src/app/fonts.ts loads the files.
 */
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import subsetFont from "subset-font";

const require = createRequire(import.meta.url);
const OUT = fileURLToPath(new URL("../src/fonts/", import.meta.url));
const BYTES_PER_KB = 1024;
const kb = (bytes) => Math.round(bytes.length / BYTES_PER_KB);

/**
 * Fontsource's "latin" subset, as first and last code points. The other
 * alphabets stay in Fontsource's own files (src/styles.css), which browsers
 * only fetch for a page that has such a letter.
 */
const LATIN = [
	[0x00_20, 0x00_ff],
	[0x01_31, 0x01_31],
	[0x01_52, 0x01_53],
	[0x02_bb, 0x02_bc],
	[0x02_c6, 0x02_c6],
	[0x02_da, 0x02_da],
	[0x02_dc, 0x02_dc],
	[0x03_04, 0x03_04],
	[0x03_08, 0x03_08],
	[0x03_29, 0x03_29],
	[0x20_00, 0x20_6f],
	[0x20_ac, 0x20_ac],
	[0x21_22, 0x21_22],
	[0x21_91, 0x21_91],
	[0x21_93, 0x21_93],
	[0x22_12, 0x22_12],
	[0x22_15, 0x22_15],
	[0xfe_ff, 0xfe_ff],
	[0xff_fd, 0xff_fd],
];

/**
 * A number fixes an axis; min and max keep that part of it. A weight, width or
 * size outside these shows as the nearest one the file has, so widen the
 * range here before using one in src/styles.css.
 */
const FONTS = [
	{
		// Running text, up to the 25 px logo. Optical size follows the font size.
		name: "bricolage-text",
		package: "@fontsource-variable/bricolage-grotesque",
		file: "bricolage-grotesque-latin-standard-normal.woff2",
		axes: {
			opsz: { max: 28, min: 12 },
			wdth: 100,
			wght: { max: 800, min: 400 },
		},
	},
	{
		// Headings and big figures: .display (width 92) and .numeral (width 84)
		name: "bricolage-display",
		package: "@fontsource-variable/bricolage-grotesque",
		file: "bricolage-grotesque-latin-standard-normal.woff2",
		axes: { opsz: 96, wdth: { max: 92, min: 84 }, wght: 800 },
	},
	{
		// Labels, data and buttons (width 87.5), and the receipt (width 75)
		name: "martian-mono",
		package: "@fontsource-variable/martian-mono",
		file: "martian-mono-latin-wdth-normal.woff2",
		axes: { wdth: { max: 100, min: 75 }, wght: { max: 700, min: 400 } },
	},
];

const characters = LATIN.flatMap(([first, last]) =>
	Array.from({ length: last - first + 1 }, (_, i) =>
		String.fromCodePoint(first + i)
	)
).join("");

await mkdir(OUT, { recursive: true });
await Promise.all(
	FONTS.map(async ({ axes, file, name, package: from }) => {
		const source = await readFile(require.resolve(`${from}/files/${file}`));
		const font = await subsetFont(source, characters, {
			targetFormat: "woff2",
			variationAxes: axes,
		});
		await writeFile(path.join(OUT, `${name}.woff2`), font);
		// The SIL Open Font License asks for its text to travel with the font.
		const [, family] = from.split("/");
		await copyFile(
			require.resolve(`${from}/LICENSE`),
			path.join(OUT, `${family}-LICENSE.txt`)
		);
		console.log(`fonts: ${name}.woff2, ${kb(font)} KB from ${kb(source)} KB`);
	})
);
