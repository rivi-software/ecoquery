/*
 * Moves the SQL drizzle-kit has just generated to where Alchemy applies it
 * from: .drizzle/primary/*.sql to drizzle/, .drizzle/shard/*.sql to
 * drizzle-shard/. Those two folders hold nothing but migrations, which is the
 * layout Alchemy reads; drizzle-kit's own snapshots stay behind in .drizzle/.
 * Run by `npm run db:generate`.
 */
import { readdirSync, renameSync } from "node:fs";
import path from "node:path";

const FOLDERS = [
	[".drizzle/primary", "drizzle"],
	[".drizzle/shard", "drizzle-shard"],
];

for (const [from, to] of FOLDERS) {
	for (const file of readdirSync(from)) {
		if (file.endsWith(".sql")) {
			renameSync(path.join(from, file), path.join(to, file));
			console.log(`${to}/${file}`);
		}
	}
}
