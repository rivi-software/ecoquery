import { jsonLd } from "#/lib/site";

/** Schema.org data about the page, for search engines. */
export const JsonLd = ({ data }: { data: object }) => (
	<script
		// oxlint-disable-next-line react/no-danger -- our own data, with "<" escaped (jsonLd)
		dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
		type="application/ld+json"
	/>
);
