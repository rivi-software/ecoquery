import type { Metadata } from "next";

import { JsonLd } from "#/components/json-ld";
import { DATASET, record } from "#/data";
import { EXCLUDED } from "#/lib/impact";
import { SITE_STRUCTURED_DATA, seo } from "#/lib/site";

import type { Sources } from "./home";
import { Home } from "./home";

export const metadata: Metadata = seo("home");

// Cuts a publisher name before its first bracket, comma or slash.
const PUBLISHER_SEPARATOR = /[(,/]/u;

/**
 * The page shows how many figures the dataset has and who published the
 * sources behind EXCLUDED, but the dataset is a 250 KB module. Read here, on
 * the server, it reaches the page as these few values and the browser never
 * downloads it for this page.
 */
const datasetFacts = (): { figures: number; sources: Sources } => {
	const sources: Sources = {};
	for (const { basis } of EXCLUDED) {
		const { source } = record(basis);
		sources[basis] = {
			url: source.url,
			name: source.publisher.split(PUBLISHER_SEPARATOR)[0].trim(),
			year: source.published.slice(0, 4),
		};
	}
	return { figures: DATASET.length, sources };
};

const HomePage = () => (
	<>
		<JsonLd data={SITE_STRUCTURED_DATA} />
		<Home {...datasetFacts()} />
	</>
);

export default HomePage;
