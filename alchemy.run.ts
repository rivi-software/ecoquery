import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import { AlchemyContext } from "alchemy/AlchemyContext";
import * as RemovalPolicy from "alchemy/RemovalPolicy";
import { Stack } from "alchemy/Stack";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

/*
 * Everything EcoQuery runs on at Cloudflare: the Worker that serves the
 * Next.js app, its databases, and the bindings the app reads through
 * `cf()` in src/server/cloudflare.ts.
 *
 *   npm run dev                      the app on localhost:3000, with local databases
 *   npx alchemy deploy --stage prod  production, at ecoquery.eu
 *   npx alchemy deploy --stage pr-1  a copy of its own, at a workers.dev address
 *
 * Each stage has its own Worker and its own databases. README.md has the rest.
 */

/** The stage that serves ecoquery.eu. */
const PRODUCTION = "prod";

/**
 * The one address the site is served from. Other attached domains redirect here (src/proxy.ts).
 * Keep in step with SITE_URL in src/lib/site.ts: importing it here keeps it out of the worker bundle.
 */
const PRODUCTION_URL = "https://ecoquery.eu";

/** Where `npm run dev` serves the app. Sign-in only works on this port. */
const DEV_PORT = 3000;

/** Set by `npm run preview` (package.json). */
const DEV_MODE = process.env.ECOQUERY_DEV === "preview" ? "preview" : "hmr";

const inProduction = Stack.useSync(({ stage }) => stage === PRODUCTION);

/**
 * A D1 database in the EU jurisdiction, which keeps its data, and any read
 * replicas, inside the EU. Production's keep the names they had before
 * Alchemy managed them, so the first deploy adopts them (`--adopt`) instead
 * of making new ones, and they are never deleted with the stack. A deploy
 * applies the migrations in `migrations` that haven't run yet.
 *
 * Jurisdiction can't change once a database exists: a different value here
 * would replace the database and lose its data.
 */
const database = (id: string, productionName: string, migrations: string) =>
	Cloudflare.D1.Database(
		id,
		Stack.useSync(({ stage }) => ({
			name: stage === PRODUCTION ? productionName : undefined,
			jurisdiction: "eu" as const,
			migrations,
		}))
	).pipe(RemovalPolicy.retain(inProduction));

/** Auth, API tokens and usage shard 0. */
export const Database = database("Database", "ecoquery", "./drizzle");

// Usage-data shards (src/db/shard-routing.ts). Shard 0 is Database above.
export const UsageShard1 = database(
	"UsageShard1",
	"ecoquery-usage-1",
	"./drizzle-shard"
);
export const UsageShard2 = database(
	"UsageShard2",
	"ecoquery-usage-2",
	"./drizzle-shard"
);
export const UsageShard3 = database(
	"UsageShard3",
	"ecoquery-usage-3",
	"./drizzle-shard"
);

export const Website = Cloudflare.Website.Nextjs(
	"Website",
	Stack.useSync(({ stage }) => {
		const production = stage === PRODUCTION;
		/**
		 * A secret the site can start without: production must have it, or the
		 * deploy fails; elsewhere it may be left empty, and what needs it (GitHub
		 * sign-in, the contact form) says so when used.
		 */
		const optionalElsewhere = (name: string) =>
			production
				? Config.Redacted(name)
				: Config.Redacted(name).pipe(Config.withDefault(Redacted.make("")));
		return {
			name: production ? "ecoquery" : undefined,
			// Every hostname that reaches the app. All but the first redirect to it.
			domain: production
				? {
						name: "ecoquery.eu",
						aliases: ["www.ecoquery.eu", "ecoquery.nl", "www.ecoquery.nl"],
					}
				: undefined,
			// Most requests read or write D1, which lives in one region. Smart Placement
			// runs the Worker near the database when that beats running near the visitor.
			placement: { mode: "smart" as const },
			// Static files (public/ and Next.js's own under /_next/static/) are
			// served by Cloudflare without starting the Worker, as OpenNext sets
			// things up by default. public/_headers has their headers.
			assets: { runWorkerFirst: false },
			// The same build as `npm run build`: the link-preview images, then Next.js.
			// Minified: Cloudflare loads and compiles the whole Worker each time it
			// starts a new copy, and whoever asked for that page waits for it.
			openNext: { buildCommand: "npm run build", minify: true },
			// `npm run dev` runs `next dev`, with hot reloading. `npm run preview`
			// builds the Worker as a deploy would and runs that in workerd, the
			// runtime Cloudflare uses. Both use local stand-ins for the bindings below.
			dev: { mode: DEV_MODE, port: DEV_PORT },
			env: {
				DB: Database,
				USAGE_SHARD_1: UsageShard1,
				USAGE_SHARD_2: UsageShard2,
				USAGE_SHARD_3: UsageShard3,
				// Better Auth checks request origins against this. Every other
				// stage gets the address it is served at: its workers.dev address
				// when deployed, http://localhost:3000 under `npm run dev`.
				BETTER_AUTH_URL: production ? PRODUCTION_URL : Cloudflare.Worker.URL,
				// Sends password-reset email and contact form messages through
				// Cloudflare Email Service.
				EMAIL: Cloudflare.Email.SendEmail("EMAIL", {
					allowedSenderAddresses: ["no-reply@ecoquery.eu"],
				}),
				// Rate-limit namespace IDs are shared by every Worker in the Cloudflare account:
				// two Workers using the same ID share one counter. EcoQuery uses 42xx. Before
				// adding one, check that no other Worker uses the ID (the ratelimit bindings in
				// GET /accounts/{id}/workers/scripts/{name}/settings).
				// Per-IP cap on every request that reaches the Worker (src/proxy.ts).
				// Counted per Cloudflare location, so it stops floods, not careful abuse.
				REQUEST_LIMITER: Cloudflare.RateLimit("REQUEST_LIMITER", {
					namespaceId: 4201,
					simple: { limit: 300, period: 60 },
				}),
				// Per-user cap on dashboard writes: logging, imports, deletes, settings.
				WRITE_LIMITER: Cloudflare.RateLimit("WRITE_LIMITER", {
					namespaceId: 4202,
					simple: { limit: 30, period: 60 },
				}),
				// Per-IP cap on contact form messages, each of which sends an email.
				CONTACT_LIMITER: Cloudflare.RateLimit("CONTACT_LIMITER", {
					namespaceId: 4203,
					simple: { limit: 3, period: 60 },
				}),
				// Secrets are read where Alchemy runs, from .env or the environment,
				// and stored on the Worker with each deploy (.env.example).
				BETTER_AUTH_SECRET: Config.Redacted("BETTER_AUTH_SECRET"),
				// Sign in with GitHub, from a GitHub OAuth app (README.md). Production
				// and local development each have their own app.
				GITHUB_CLIENT_ID: optionalElsewhere("GITHUB_CLIENT_ID"),
				GITHUB_CLIENT_SECRET: optionalElsewhere("GITHUB_CLIENT_SECRET"),
				// Checks the contact form's Turnstile tokens (src/lib/contact-form.ts
				// has the widget's public sitekey). One widget serves production and
				// localhost; the server only accepts tokens made on its own hostname.
				TURNSTILE_SECRET: optionalElsewhere("TURNSTILE_SECRET"),
				// Hands contact form messages to Supsys (src/lib/supsys.ts): the same
				// value as Supsys's FORMS_API_TOKEN. Empty locally, where messages
				// are emailed instead.
				SUPSYS_FORMS_TOKEN: optionalElsewhere("SUPSYS_FORMS_TOKEN"),
			},
		};
	})
);

/** The Worker's bindings, as server code sees them (cloudflare-env.d.ts). */
export type WebsiteEnv = Cloudflare.InferEnv<typeof Website>;

export default Alchemy.Stack(
	"EcoQuery",
	{
		providers: Cloudflare.providers(),
		// What is deployed is remembered in the Cloudflare account, so every
		// computer and CI deploy from the same record. `npm run dev` deploys
		// nothing: its record stays in .alchemy/, and it needs no Cloudflare login.
		state: Layer.unwrap(
			AlchemyContext.useSync(({ dev }) =>
				dev ? Alchemy.localState() : Cloudflare.state()
			)
		),
	},
	Effect.gen(function* stack() {
		const site = yield* Website;
		return { url: site.url };
	})
);
