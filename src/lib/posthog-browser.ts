/**
 * PostHog as the browser uses it, loaded on demand by src/lib/analytics.ts so
 * it stays off the critical path. The slim build plus the features the site
 * has on: clicks, pageviews, heatmaps, dead clicks, web vitals, errors and
 * session recordings. The full build adds surveys, feature flags, product
 * tours, the toolbar and more, all of which are off here.
 *
 * Turning on another feature takes its extension in EXTENSIONS as well as its
 * setting in `posthog.init`: without the extension the setting does nothing,
 * and nothing says so.
 */
import {
	AnalyticsExtensions,
	ErrorTrackingExtensions,
	SessionReplayExtensions,
} from "posthog-js/dist/extension-bundles";
// Bundled, as PostHog would load these from its servers
import "posthog-js/dist/exception-autocapture";
import "posthog-js/dist/web-vitals";
import "posthog-js/dist/dead-clicks-autocapture";

export const EXTENSIONS = {
	...AnalyticsExtensions,
	...ErrorTrackingExtensions,
	...SessionReplayExtensions,
};

export { default as posthog } from "posthog-js/dist/module.slim";
