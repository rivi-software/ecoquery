"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
	useCallback,
	useDeferredValue,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { Checkbox } from "#/components/checkbox";
import { GitHubMark } from "#/components/github-button";
import { Link } from "#/components/link";
import { PixelIcon } from "#/components/pixel-icon";
import type { SelectOption } from "#/components/select";
import { Select } from "#/components/select";
import { ShareBar } from "#/components/share-bar";
import type {
	Datum,
	Figure,
	FigureNotes,
	SourceType,
	Topic,
} from "#/data/schema";
import { formatAlso, formatValue, SOURCE_TYPES, TOPICS } from "#/data/schema";
import { track } from "#/lib/analytics";
import {
	countBySource,
	countByTopic,
	filterIgnoringTopic,
} from "#/lib/dataset-filter";
import { withSearch } from "#/lib/search-params";
import { DATASET_LICENSE, OPERATOR, SOURCE_REPO } from "#/lib/site";

/** The page's choices in its address, so a filtered view can be shared */
interface DataSearch {
	/** What was typed in the search box */
	q?: string;
	selfReports?: "hidden";
	topic?: string;
}

const TOPIC_KEYS = Object.keys(TOPICS) as Topic[];

/** Counts the page shows about the whole dataset */
const describeDataset = (records: readonly Figure[], sourceCount: number) => {
	const selfReports = records.filter((d) => d.source.type === "vendor").length;
	const share = (n: number) => `${Math.round((n / records.length) * 100)}%`;
	return {
		bySource: countBySource(records),
		headline: [
			{ label: "published figures", value: String(records.length) },
			{ label: "source documents", value: String(sourceCount) },
			{
				label: "from independent sources",
				value: share(records.length - selfReports),
			},
			{
				label: "read at the source",
				value: share(records.filter((d) => d.verified).length),
			},
		],
		selfReports,
		topics: TOPIC_KEYS.filter((t) => records.some((d) => d.topic === t)),
		total: records.length,
	};
};

type DatasetDescription = ReturnType<typeof describeDataset>;

/**
 * What each source counted and its limits, by record id. The page leaves
 * these out until someone opens a figure, then loads them all at once.
 */
const notesQuery = queryOptions({
	queryFn: async (): Promise<Map<string, FigureNotes>> => {
		const response = await fetch("/data.json");
		if (!response.ok) {
			throw new Error(`Loading /data.json failed with ${response.status}`);
		}
		const { records } = (await response.json()) as { records: Datum[] };
		return new Map(
			records.map(({ boundary, caveats, id }) => [id, { boundary, caveats }])
		);
	},
	queryKey: ["dataset-notes"],
	staleTime: Number.POSITIVE_INFINITY,
});

const figures = (n: number) => `${n} ${n === 1 ? "figure" : "figures"}`;

/** Who published a record. Only company self-reports get the loud stamp. */
const SourceLabel = ({ type }: { type: SourceType }) =>
	type === "vendor" ? (
		<span className="caption border-stamp text-stamp inline-block border-2 px-1.5 py-0.5 whitespace-nowrap">
			{SOURCE_TYPES[type]}
		</span>
	) : (
		<span className="caption whitespace-nowrap">{SOURCE_TYPES[type]}</span>
	);

/** What the source counted and its limits, once they have loaded */
const FigureNotesList = ({ id }: { id: string }) => {
	const { data, isError, refetch } = useQuery(notesQuery);
	if (isError) {
		return (
			<p className="m-0">
				What the source counted didn&apos;t load.{" "}
				<button
					className="link cursor-pointer"
					onClick={() => refetch()}
					type="button"
				>
					Try again
				</button>
			</p>
		);
	}
	const notes = data?.get(id);
	if (!notes) {
		return (
			<p className="text-ink-soft m-0">Loading what the source counted…</p>
		);
	}
	return (
		<>
			<div>
				<dt className="caption mb-1">What it counts</dt>
				<dd className="m-0">{notes.boundary}</dd>
			</div>
			{Boolean(notes.caveats) && (
				<div>
					<dt className="caption mb-1">Limits and criticism</dt>
					<dd className="m-0">{notes.caveats}</dd>
				</div>
			)}
		</>
	);
};

/** The quote, its source and notes, drawn only once a figure is opened */
const FigureBody = ({ d }: { d: Figure }) => (
	<div className="bg-card grid gap-6 px-1 pt-2 pb-6 wrap-anywhere sm:px-3 lg:grid-cols-[3fr_2fr]">
		<figure className="m-0">
			<blockquote className="m-0 border-l-4 pl-4 text-lg leading-relaxed">
				“{d.quote}”
			</blockquote>
			<figcaption className="data mt-3 pl-5">
				<a
					className="link"
					href={d.source.url}
					rel="noopener noreferrer"
					target="_blank"
				>
					{d.source.title}
				</a>
				<span className="text-ink-soft">
					{" "}
					· {d.source.publisher}, {d.source.published}
				</span>
			</figcaption>
		</figure>
		<dl aria-live="polite" className="m-0 grid content-start gap-4 text-sm">
			<FigureNotesList id={d.id} />
			<div className="data text-ink-soft flex flex-wrap gap-x-4">
				{Boolean(d.yearOfData) && <span>Figure describes {d.yearOfData}</span>}
				<span>
					Record <code>{d.id}</code>
				</span>
			</div>
		</dl>
	</div>
);

const Record = ({ d }: { d: Figure }) => {
	const also = formatAlso(d);
	const [open, setOpen] = useState(false);
	return (
		<li className="border-t-2 first:border-t-0">
			<details
				className="group"
				onToggle={(event) => setOpen(event.currentTarget.open)}
			>
				<summary className="hover:bg-card group-open:bg-card grid cursor-pointer list-none grid-cols-[1fr_auto] items-start gap-x-4 gap-y-3 px-1 py-4 wrap-anywhere marker:hidden sm:grid-cols-[1fr_auto_auto] sm:gap-x-6 sm:px-3 [&::-webkit-details-marker]:hidden">
					<span>
						<span className="block">
							<span className="font-bold">{d.metric}</span>
							<span className="text-ink-soft"> · {d.subject}</span>
						</span>
						<span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
							<SourceLabel type={d.source.type} />
							<span className="data">
								{d.source.publisher}, {d.source.published.slice(0, 4)}
							</span>
							{!d.verified && (
								<span className="data text-ink-soft">
									· not checked at source
								</span>
							)}
						</span>
					</span>
					<span className="col-start-1 sm:col-start-2 sm:row-start-1 sm:text-right">
						<span className="numeral block text-3xl">{formatValue(d)}</span>
						{also && (
							<span className="data text-ink-soft mt-1 block">
								also given: {also}
							</span>
						)}
					</span>
					<span
						aria-hidden
						className="col-start-2 row-start-1 grid size-7 place-items-center border-2 sm:col-start-3"
					>
						<PixelIcon
							className="transition-transform group-open:rotate-180"
							name="chevron-down"
							size={12}
						/>
					</span>
				</summary>
				{open && <FigureBody d={d} />}
			</details>
		</li>
	);
};

const SourcePanel = ({
	dataset: { bySource, selfReports, total },
}: {
	dataset: DatasetDescription;
}) => (
	<aside className="panel self-start p-5 sm:p-6">
		<h2 className="caption m-0">Who the figures come from</h2>
		<div className="mt-4 flex h-3 border-2" role="presentation">
			<div
				className="bg-ink h-full"
				style={{ width: `${100 - (selfReports / total) * 100}%` }}
			/>
			<div className="bg-stamp h-full flex-1" />
		</div>
		<p className="data mt-2 mb-0 flex justify-between gap-4">
			<span>{total - selfReports} independent</span>
			<span className="text-stamp">{selfReports} self-reported</span>
		</p>
		<ul className="m-0 mt-5 grid list-none gap-2 border-t-2 p-0 pt-4">
			{bySource.map(([type, n]) => (
				<li
					className="grid grid-cols-[1fr_4.5rem_2rem] items-center gap-3 text-sm"
					key={type}
				>
					<span>{SOURCE_TYPES[type]}</span>
					<span className="dither-25 h-2">
						<span
							className={`block h-full ${type === "vendor" ? "bg-stamp" : "bg-ink"}`}
							style={{ width: `${(n / bySource[0][1]) * 100}%` }}
						/>
					</span>
					<span className="data text-right">{n}</span>
				</li>
			))}
		</ul>
	</aside>
);

const TopicList = ({
	counts,
	onChange,
	topic,
	topics,
	total,
}: {
	counts: Map<Topic, number>;
	onChange: (topic: Topic | "all") => void;
	topic: Topic | "all";
	topics: readonly Topic[];
	total: number;
}) => (
	<nav
		aria-label="Topics"
		className="hidden lg:sticky lg:top-[calc(var(--header-height)_+_1.25rem)] lg:block lg:self-start"
	>
		<p className="caption m-0 mb-3">Topics</p>
		<ul className="topic-list">
			{(["all", ...topics] as const).map((t) => {
				const n = t === "all" ? total : (counts.get(t) ?? 0);
				return (
					<li key={t}>
						<button
							aria-pressed={t === topic}
							disabled={n === 0 && t !== topic}
							onClick={() => onChange(t)}
							type="button"
						>
							<span>{t === "all" ? "All topics" : TOPICS[t]}</span>
							<span className="data">{n}</span>
						</button>
					</li>
				);
			})}
		</ul>
	</nav>
);

/** How long typing pauses before the search goes into the address */
const QUERY_DELAY_MS = 300;

const isTopic = (value: string | undefined): value is Topic =>
	value !== undefined && Object.hasOwn(TOPICS, value);

/** Leaves empty and default choices out of the address */
const orUndefined = (text: string): string | undefined =>
	text.trim() === "" ? undefined : text.trim();

/** What the address says to show. An unknown topic shows all topics. */
const useDataSearch = (): DataSearch => {
	const params = useSearchParams();
	return {
		q: params.get("q") ?? undefined,
		selfReports: params.get("selfReports") === "hidden" ? "hidden" : undefined,
		topic: params.get("topic") ?? undefined,
	};
};

/**
 * @param compiled When the dataset was compiled, YYYY-MM
 * @param records Every figure, without the notes that load when one opens
 * @param sourceCount Distinct documents the figures come from
 */
export const DataPage = ({
	compiled,
	records,
	sourceCount,
}: {
	compiled: string;
	records: readonly Figure[];
	sourceCount: number;
}) => {
	const dataset = useMemo(
		() => describeDataset(records, sourceCount),
		[records, sourceCount]
	);
	const search = useDataSearch();
	const topic: Topic | "all" = isTopic(search.topic) ? search.topic : "all";
	const hideVendor = search.selfReports === "hidden";
	const [query, setQuery] = useState(search.q ?? "");
	const deferredQuery = useDeferredValue(query);
	const resultsRef = useRef<HTMLDivElement>(null);

	// Replaces the address without a new history entry, a scroll to the top, a
	// trip to the server or the page-change wipe: the visitor is still on the
	// same page. Next.js notices and useSearchParams follows.
	const writeSearch = useCallback((next: Partial<DataSearch>) => {
		const { pathname, search: now } = window.location;
		const current = Object.fromEntries(new URLSearchParams(now));
		window.history.replaceState(
			null,
			"",
			withSearch(pathname, { ...current, ...next })
		);
	}, []);

	// The search box answers each key at once; the address follows once
	// typing pauses.
	const addressQuery = search.q;
	useEffect(() => {
		const q = orUndefined(query);
		if (q === orUndefined(addressQuery ?? "")) {
			return;
		}
		const timer = setTimeout(() => writeSearch({ q }), QUERY_DELAY_MS);
		return () => clearTimeout(timer);
	}, [query, addressQuery, writeSearch]);

	const matching = useMemo(
		() => filterIgnoringTopic(records, { hideVendor, query: deferredQuery }),
		[records, hideVendor, deferredQuery]
	);
	const counts = useMemo(() => countByTopic(matching), [matching]);
	const shown =
		topic === "all" ? matching : matching.filter((d) => d.topic === topic);
	const filtered = topic !== "all" || hideVendor || query.trim() !== "";

	const topicOptions: SelectOption<Topic | "all">[] = [
		{ hint: String(matching.length), label: "All topics", value: "all" },
		...dataset.topics.map((t) => ({
			hint: String(counts.get(t) ?? 0),
			label: TOPICS[t],
			value: t,
		})),
	];

	/** Back to the top of the list when it has scrolled away */
	const showFromTop = () => {
		const top = resultsRef.current?.getBoundingClientRect().top;
		if (top !== undefined && top < 0) {
			resultsRef.current?.scrollIntoView();
		}
	};
	const chooseTopic = (t: Topic | "all") => {
		showFromTop();
		writeSearch({ topic: t === "all" ? undefined : t });
	};
	const chooseHideVendor = (hide: boolean) => {
		writeSearch({ selfReports: hide ? "hidden" : undefined });
	};
	const clearFilters = () => {
		setQuery("");
		showFromTop();
		writeSearch({
			q: undefined,
			selfReports: undefined,
			topic: undefined,
		});
	};

	return (
		<div className="page-wrap py-12 sm:py-16">
			<header className="grid gap-10 pb-12 lg:grid-cols-[1.3fr_0.7fr] lg:gap-14">
				<div>
					<p className="kicker m-0 mb-5">Open data · {DATASET_LICENSE.name}</p>
					<h1 className="display text-6xl sm:text-7xl">The dataset</h1>
					<p className="mt-6 max-w-[38rem] text-lg">
						Published figures on what AI costs in energy, carbon and water. Each
						one keeps the sentence it came from, what the source counted, and
						what it left out.
					</p>
					<dl className="m-0 mt-8 grid grid-cols-2 border-2 sm:grid-cols-4">
						{dataset.headline.map(({ label, value }, i) => (
							<div
								className={`grid content-start gap-1.5 p-4 ${i % 2 === 1 ? "border-l-2" : ""} ${i >= 2 ? "border-t-2 sm:border-t-0" : ""} ${i === 2 ? "sm:border-l-2" : ""}`}
								key={label}
							>
								<dt className="caption order-2">{label}</dt>
								<dd className="numeral order-1 m-0 text-4xl">{value}</dd>
							</div>
						))}
					</dl>
					<p className="text-ink-soft mt-6 max-w-[38rem]">
						Figures are not averaged or reconciled. Where sources disagree, both
						are here. Numbers a company reports about itself are marked, because
						nobody outside can check them.{" "}
						<Link className="link text-ink" href="/methodology">
							How the site uses these
						</Link>
					</p>
					<div className="mt-7 flex flex-wrap items-center gap-3">
						<a
							className="btn-secondary"
							href="/data.json"
							onClick={() => track("dataset_downloaded", { format: "json" })}
						>
							Download JSON
						</a>
						<a
							className="btn-secondary"
							href="/data.csv"
							onClick={() => track("dataset_downloaded", { format: "csv" })}
						>
							Download CSV
						</a>
						<a
							className="btn-secondary"
							href={`${SOURCE_REPO.url}/blob/main/src/data/ai-impact.json`}
							rel="noopener"
						>
							<GitHubMark />
							View on GitHub
						</a>
					</div>
					<p className="data mt-3 mb-0">
						Compiled {compiled} by {OPERATOR.name} ·{" "}
						<Link className="link" href="/terms#the-dataset">
							{DATASET_LICENSE.name}
						</Link>{" "}
						· Missing a source, or a figure wrong?{" "}
						<Link className="link" href="/contact?topic=data">
							Tell us
						</Link>
					</p>
					<ShareBar className="mt-6" page="data" />
				</div>

				<SourcePanel dataset={dataset} />
			</header>

			<div className="grid gap-x-12 lg:grid-cols-[15rem_1fr]">
				<TopicList
					counts={counts}
					onChange={chooseTopic}
					topic={topic}
					topics={dataset.topics}
					total={matching.length}
				/>

				<div
					className="min-w-0 scroll-mt-[calc(var(--header-height)_+_1rem)]"
					ref={resultsRef}
				>
					<search className="bg-paper z-10 grid gap-x-6 gap-y-3 border-y-2 py-3 sm:sticky sm:top-[calc(var(--header-height)_-_2px)] sm:grid-cols-[1fr_auto] lg:grid-cols-[1fr_auto_auto] lg:items-end">
						<label className="field">
							Search
							<input
								autoComplete="off"
								onChange={(event) => setQuery(event.currentTarget.value)}
								placeholder="Model, company or word"
								type="search"
								value={query}
							/>
						</label>
						<Select
							className="sm:w-64 lg:hidden"
							label="Topic"
							onChange={chooseTopic}
							options={topicOptions}
							value={topic}
						/>
						<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:col-span-2 lg:col-span-1 lg:pb-2.5">
							<Checkbox
								checked={hideVendor}
								className="data"
								onChange={chooseHideVendor}
							>
								Hide company self-reports
							</Checkbox>
							<span aria-live="polite" className="data whitespace-nowrap">
								{shown.length} of {figures(dataset.total)}
							</span>
						</div>
					</search>

					{shown.length === 0 && (
						<div className="panel mt-10 grid justify-items-start gap-4 p-6">
							<p className="m-0 text-lg">
								No figures match
								{query.trim() ? ` “${query.trim()}”` : ""}
								{topic === "all" ? "" : ` in ${TOPICS[topic]}`}
								{hideVendor ? " without company self-reports" : ""}.
							</p>
							<button
								className="btn-secondary"
								onClick={clearFilters}
								type="button"
							>
								Show all figures
							</button>
						</div>
					)}

					{(topic === "all" ? dataset.topics : [topic]).map((t) => {
						const rows = shown.filter((d) => d.topic === t);
						if (rows.length === 0) {
							return null;
						}
						return (
							<section aria-labelledby={`topic-${t}`} className="pt-12" key={t}>
								<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
									<h2 className="display m-0 text-4xl" id={`topic-${t}`}>
										{TOPICS[t]}
									</h2>
									<span className="data">{figures(rows.length)}</span>
								</div>
								<ul className="m-0 mt-5 list-none border-y-2 p-0">
									{rows.map((d) => (
										<Record d={d} key={d.id} />
									))}
								</ul>
							</section>
						);
					})}

					{filtered && shown.length > 0 && (
						<p className="data mt-8 mb-0">
							Showing {shown.length} of {figures(dataset.total)}.{" "}
							<button
								className="link cursor-pointer"
								onClick={clearFilters}
								type="button"
							>
								Show all
							</button>
						</p>
					)}
				</div>
			</div>
		</div>
	);
};
