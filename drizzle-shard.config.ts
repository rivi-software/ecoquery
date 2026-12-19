import { defineConfig } from "drizzle-kit";

// Migrations for the usage-shard databases (UsageShard1-3 in alchemy.run.ts).
// The primary database uses drizzle.config.ts, which explains the folders:
// the SQL ends up in drizzle-shard/.
export default defineConfig({
	out: "./.drizzle/shard",
	schema: "./src/db/shard-schema.ts",
	dialect: "sqlite",
});
