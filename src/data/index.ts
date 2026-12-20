import raw from "./ai-impact.json";
import type { Citations, Datum, Figure } from "./schema";

export const DATASET = raw as Datum[];
export const DATASET_COMPILED = "2026-12";

const BY_ID = new Map(DATASET.map((d) => [d.id, d]));

/** Looks up a record the model or the site cites. Throws on a bad id. */
export const record = (id: string): Datum => {
	const d = BY_ID.get(id);
	if (!d) {
		throw new Error(`No dataset record with id ${id}`);
	}
	return d;
};

/** Distinct documents the records were read from. */
export const SOURCE_COUNT = new Set(DATASET.map((d) => d.source.url)).size;

/** The cited records' figures and sources, for a page to show without the dataset. */
export const citations = (ids: Iterable<string>): Citations =>
	Object.fromEntries(
		[...new Set(ids)].map((id) => {
			const { high, low, source, subject, unit, value } = record(id);
			const { publisher, type, url } = source;
			return [
				id,
				{
					high,
					id,
					low,
					source: { publisher, type, url },
					subject,
					unit,
					value,
				},
			];
		})
	);

/** A record without its longest parts, for the data page's list. */
export const figureOf = ({
	high,
	id,
	low,
	metric,
	quote,
	source,
	subject,
	topic,
	unit,
	value,
	verified,
	yearOfData,
}: Datum): Figure => ({
	high,
	id,
	low,
	metric,
	quote,
	source,
	subject,
	topic,
	unit,
	value,
	verified,
	yearOfData,
});
