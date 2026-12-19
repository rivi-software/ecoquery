import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The ecoquery CLI, served from the site so it can be installed with curl
 * (see Settings → Agents). The source is cli/ecoquery.mjs, read when the site
 * is built: the answer is made once and served as a file from then on, so
 * nothing reads the disk on the Worker, which has none.
 */
export const dynamic = "force-static";

export const GET = () =>
	new Response(
		readFileSync(path.join(process.cwd(), "cli/ecoquery.mjs"), "utf-8"),
		{
			headers: {
				"content-type": "text/javascript; charset=utf-8",
				"cache-control": "public, max-age=3600",
			},
		}
	);
