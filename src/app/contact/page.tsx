import type { Metadata } from "next";

import { topicParam } from "#/lib/contact-form";
import type { PageSearch } from "#/lib/search-params";
import { textParam } from "#/lib/search-params";
import { seo } from "#/lib/site";

import { Contact } from "./contact-page";

export const metadata: Metadata = seo("contact");

const ContactPage = async ({ searchParams }: { searchParams: PageSearch }) => {
	const search = await searchParams;
	return <Contact linkedTopic={topicParam(textParam(search.topic))} />;
};

export default ContactPage;
