"use client";

import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useCallback } from "react";

import { Link, useNavigate } from "#/components/link";
import { Select } from "#/components/select";
import { useUser } from "#/components/session";
import { useGridIntensity } from "#/components/use-settings";
import { NO_CAPTURE } from "#/lib/analytics";
import type { InteractionKind } from "#/lib/impact";
import {
	formatCo2,
	formatEnergy,
	formatKgCo2,
	INTERACTION_TYPES,
	impactFromEnergy,
} from "#/lib/impact";
import { modelLabel } from "#/lib/models";
import { deleteEntryMutation, historyQuery } from "#/lib/queries";
import { withSearch } from "#/lib/search-params";

const DeleteEntryButton = ({ id, date }: { id: number; date: string }) => {
	const { mutate, isPending } = useMutation(deleteEntryMutation);
	const remove = useCallback(() => mutate(id), [id, mutate]);

	return (
		<button
			aria-label={`Delete entry from ${date}`}
			className="hover:text-destructive cursor-pointer disabled:opacity-50"
			disabled={isPending}
			onClick={remove}
			type="button"
		>
			<Trash2 className="size-4" />
		</button>
	);
};

/** A link to the page before or after. Without an address there is none, and it shows greyed out. */
const PageLink = ({
	children,
	href,
}: {
	children: string;
	href: string | undefined;
}) =>
	href ? (
		<Link className="btn-secondary" href={href}>
			{children}
		</Link>
	) : (
		<span
			aria-disabled="true"
			className="btn-secondary pointer-events-none opacity-40"
		>
			{children}
		</span>
	);

/** One page of the entries, optionally for one tool: /history?page=2&tool=Claude */
export const History = ({ page, tool }: { page: number; tool?: string }) => {
	const user = useUser();
	const { data } = useSuspenseQuery(historyQuery(user.id, { page, tool }));
	const navigate = useNavigate();
	const gPerKwh = useGridIntensity();
	const toolOptions = [
		{ label: "All tools", value: "" },
		...data.tools.map((t) => ({ label: t, value: t })),
	];
	const onTool = useCallback(
		(next: string) => navigate(withSearch("/history", { tool: next })),
		[navigate]
	);

	return (
		<div className="space-y-8">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<div className="kicker">
						{data.total.toLocaleString()} logged{" "}
						{data.total === 1 ? "entry" : "entries"} ·{" "}
						{formatKgCo2(impactFromEnergy(data.energyWh, gPerKwh).co2g)}
					</div>
					<h1 className="display mt-3 text-5xl sm:text-6xl">History</h1>
				</div>
				{data.tools.length > 1 && (
					<Select
						className="w-48"
						label="Tool"
						onChange={onTool}
						options={toolOptions}
						value={tool ?? ""}
					/>
				)}
			</header>

			{data.entries.length === 0 ? (
				<div className="border-2 border-dashed p-10 text-center">
					<p className="m-0">
						Nothing logged yet. Imported chats show up on the overview as
						monthly totals.
					</p>
					<Link className="btn-primary mt-6" href="/log">
						Log usage
					</Link>
				</div>
			) : (
				// `relative`, so the table's screen-reader-only heading stays inside
				// this scrolling box. Without it the page itself scrolled sideways on phones.
				<div className="panel relative overflow-x-auto">
					<table className="w-full min-w-[40rem] border-collapse text-left text-xs">
						<thead>
							<tr className="text-[10px] tracking-[0.14em] uppercase">
								<th className="p-3 font-normal">Date</th>
								<th className="p-3 font-normal">Tool</th>
								<th className="p-3 font-normal">Use</th>
								<th className="p-3 text-right font-normal">Energy</th>
								<th className="p-3 text-right font-normal">Carbon</th>
								<th className="w-10 p-3">
									<span className="sr-only">Delete</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{data.entries.map((e) => (
								<tr className="border-t-2 align-top" key={e.id}>
									<td className="p-3 whitespace-nowrap tabular-nums">
										{e.date}
									</td>
									<td className="p-3">
										<span className="block font-bold">{e.tool}</span>
										{Boolean(e.model) && (
											<span className="text-ink-soft text-[11px]">
												{modelLabel(e.model as string)}
											</span>
										)}
										{e.source === "agent" && (
											<span className="text-ink-soft block text-[11px]">
												Logged by an agent
											</span>
										)}
									</td>
									<td className="p-3">
										{e.count.toLocaleString()} ×{" "}
										{(
											INTERACTION_TYPES[e.kind as InteractionKind]?.label ??
											e.kind
										).toLowerCase()}
										{Boolean(e.note) && (
											<div
												className={`text-ink-soft text-[11px] ${NO_CAPTURE}`}
											>
												{e.note}
											</div>
										)}
									</td>
									<td className="p-3 text-right whitespace-nowrap tabular-nums">
										{formatEnergy(e.energyWh)}
									</td>
									<td className="p-3 text-right whitespace-nowrap tabular-nums">
										{formatCo2(impactFromEnergy(e.energyWh, gPerKwh).co2g)}
									</td>
									<td className="p-3 text-right">
										<DeleteEntryButton date={e.date} id={e.id} />
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{data.pages > 1 && (
				<nav
					aria-label="Pages"
					className="flex items-center justify-between gap-4"
				>
					<PageLink
						href={
							page > 1
								? withSearch("/history", { page: page - 1, tool })
								: undefined
						}
					>
						← Newer
					</PageLink>
					<span className="text-xs">
						Page {page} of {data.pages}
					</span>
					<PageLink
						href={
							page < data.pages
								? withSearch("/history", { page: page + 1, tool })
								: undefined
						}
					>
						Older →
					</PageLink>
				</nav>
			)}
		</div>
	);
};
