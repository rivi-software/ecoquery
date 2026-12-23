/**
 * Public, write-only PostHog project key. It can only send events, not read
 * them. In a module of its own so the Worker can use it without bundling the
 * browser's analytics code (src/lib/analytics.ts).
 */
export const POSTHOG_KEY = "phc_qaGKgKokPYtK4TmAnYFHsA9dG8ZnTpwaNBQawEiJMnKn";
