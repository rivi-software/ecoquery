import type { Metadata } from "next";

import { SITE_NAME } from "#/lib/site";

export const metadata: Metadata = { title: `Page not found · ${SITE_NAME}` };

export { NotFound as default } from "#/components/not-found";
