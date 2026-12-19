import { defineConfig } from "drizzle-kit";

// Only used to generate SQL migrations (`npm run db:generate`). drizzle-kit
// keeps its own record of the schema in .drizzle/primary/meta; the SQL it
// writes is moved to drizzle/, which holds nothing else, because Alchemy
// applies every file there on deploy and on `npm run dev` (alchemy.run.ts).
export default defineConfig({
	out: "./.drizzle/primary",
	schema: "./src/db/schema.ts",
	dialect: "sqlite",
});
