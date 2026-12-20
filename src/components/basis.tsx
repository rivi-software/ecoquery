import { SourceLinks } from "#/components/source-links";
import { record } from "#/data";

/**
 * Links to the documents behind a figure, from its dataset record ids. For
 * server pages: it reads the dataset. Pages in the browser get citations
 * from the server and use `SourceLinks`.
 */
export const Basis = ({ ids }: { ids: readonly string[] }) => (
	<SourceLinks records={ids.map(record)} />
);
