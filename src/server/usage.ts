"use server";

import { and, desc, eq, getTableColumns, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { chatImport, usageEntry, userSettings } from "#/db/schema";
import { usageDb } from "#/db/shards";
import {
	DEFAULT_GRID,
	estimateEnergyWh,
	GRIDS,
	INTERACTION_TYPES,
} from "#/lib/impact";
import { normaliseModelId } from "#/lib/models";
import { ROLE_KEYS } from "#/lib/role";
import { DEFAULT_SETTINGS } from "#/lib/settings";

import { runAction } from "./action";
import { limitWrites, requireUser } from "./session";
import { energyWh } from "./usage-energy";

const kindSchema = z.enum(
	Object.keys(INTERACTION_TYPES) as [keyof typeof INTERACTION_TYPES]
);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const modelSchema = z
	.string()
	.trim()
	.max(60)
	.transform((m) => normaliseModelId(m) || null)
	.nullish();

/** A usage row, with its energy from the current model. */
const entryColumns = { ...getTableColumns(usageEntry), energyWh };

/** The part of a group's count that agents logged. */
const agentCount = sql<number>`sum(case when ${usageEntry.source} = 'agent' then ${usageEntry.count} else 0 end)`;

export const getDashboard = async () =>
	await runAction(async () => {
		const context = await requireUser();
		const db = usageDb(context.shard);
		const { userId } = context;
		const mine = eq(usageEntry.userId, userId);
		const month = sql<string>`substr(${usageEntry.date}, 1, 7)`;

		// One round trip to D1 for the whole dashboard.
		const [totals, byMonth, byKind, byTool, byModel, recent] = await db.batch([
			db
				.select({
					energyWh: sql<number>`coalesce(sum(${energyWh}), 0)`,
					count: sql<number>`coalesce(sum(${usageEntry.count}), 0)`,
				})
				.from(usageEntry)
				.where(mine),
			db
				.select({
					month,
					energyWh: sql<number>`sum(${energyWh})`,
					count: sql<number>`sum(${usageEntry.count})`,
				})
				.from(usageEntry)
				.where(mine)
				.groupBy(month)
				.orderBy(month),
			db
				.select({
					kind: usageEntry.kind,
					energyWh: sql<number>`sum(${energyWh})`,
					count: sql<number>`sum(${usageEntry.count})`,
				})
				.from(usageEntry)
				.where(mine)
				.groupBy(usageEntry.kind),
			db
				.select({
					tool: usageEntry.tool,
					energyWh: sql<number>`sum(${energyWh})`,
					count: sql<number>`sum(${usageEntry.count})`,
					agentCount,
				})
				.from(usageEntry)
				.where(mine)
				.groupBy(usageEntry.tool)
				.orderBy(desc(sql`sum(${energyWh})`)),
			// Null model: usage logged without saying which model
			db
				.select({
					model: usageEntry.model,
					tool: sql<string>`min(${usageEntry.tool})`,
					kind: usageEntry.kind,
					energyWh: sql<number>`sum(${energyWh})`,
					count: sql<number>`sum(${usageEntry.count})`,
					agentCount,
				})
				.from(usageEntry)
				.where(mine)
				.groupBy(usageEntry.model, usageEntry.kind)
				.orderBy(desc(sql`sum(${energyWh})`)),
			db
				.select(entryColumns)
				.from(usageEntry)
				.where(and(mine, ne(usageEntry.source, "import")))
				.orderBy(desc(usageEntry.date), desc(usageEntry.id))
				.limit(20),
		]);

		return {
			totals: totals[0],
			byMonth,
			byKind,
			byTool,
			byModel,
			recent,
		};
	});

const addManualEntrySchema = z.object({
	date: dateSchema,
	tool: z.string().trim().min(1).max(60),
	kind: kindSchema,
	model: modelSchema,
	count: z.number().int().min(1).max(100_000),
	note: z.string().trim().max(200).optional(),
});

export const addManualEntry = async (
	input: z.input<typeof addManualEntrySchema>
) =>
	await runAction(async () => {
		const context = await limitWrites();
		const data = addManualEntrySchema.parse(input);
		const db = usageDb(context.shard);
		await db.insert(usageEntry).values({
			userId: context.userId,
			source: "manual",
			date: data.date,
			tool: data.tool,
			kind: data.kind,
			model: data.model ?? null,
			count: data.count,
			energyWh: estimateEnergyWh(data.kind, data.count),
			note: data.note || null,
		});
	});

const deleteEntrySchema = z.object({ id: z.number().int() });

export const deleteEntry = async (input: z.input<typeof deleteEntrySchema>) =>
	await runAction(async () => {
		const context = await limitWrites();
		const data = deleteEntrySchema.parse(input);
		const db = usageDb(context.shard);
		await db
			.delete(usageEntry)
			.where(
				and(eq(usageEntry.id, data.id), eq(usageEntry.userId, context.userId))
			);
	});

export const getSettings = async () =>
	await runAction(async () => {
		const context = await requireUser();
		const db = usageDb(context.shard);
		const [row] = await db
			.select({
				grid: userSettings.grid,
				monthlyBudgetWh: userSettings.monthlyBudgetWh,
				role: userSettings.role,
			})
			.from(userSettings)
			.where(eq(userSettings.userId, context.userId));
		return row ?? DEFAULT_SETTINGS;
	});

const saveSettingsSchema = z.object({
	grid: z.enum(Object.keys(GRIDS) as [keyof typeof GRIDS]),
	monthlyBudgetWh: z.number().positive().max(10_000_000).nullable(),
});

export const saveSettings = async (input: z.input<typeof saveSettingsSchema>) =>
	await runAction(async () => {
		const context = await limitWrites();
		const data = saveSettingsSchema.parse(input);
		const db = usageDb(context.shard);
		await db
			.insert(userSettings)
			.values({ userId: context.userId, ...data })
			.onConflictDoUpdate({ target: userSettings.userId, set: data });
	});

const saveRoleSchema = z.object({ role: z.enum(ROLE_KEYS).nullable() });

/**
 * Saves what the user mainly uses AI for, or null to have it worked out from
 * their usage again. On its own, so it never overwrites the estimates.
 */
export const saveRole = async (input: z.input<typeof saveRoleSchema>) =>
	await runAction(async () => {
		const context = await limitWrites();
		const data = saveRoleSchema.parse(input);
		const db = usageDb(context.shard);
		await db
			.insert(userSettings)
			// A first row says its grid: the column's own default is an older one
			.values({ userId: context.userId, grid: DEFAULT_GRID, role: data.role })
			.onConflictDoUpdate({
				target: userSettings.userId,
				set: { role: data.role },
			});
	});

const PAGE_SIZE = 25;

const getHistorySchema = z.object({
	page: z.number().int().min(1).max(10_000),
	tool: z.string().max(60).optional(),
});

/** Entries logged by hand or by an agent, newest first, one page at a time. */
export const getHistory = async (input: z.input<typeof getHistorySchema>) =>
	await runAction(async () => {
		const context = await requireUser();
		const data = getHistorySchema.parse(input);
		const db = usageDb(context.shard);
		const mine = and(
			eq(usageEntry.userId, context.userId),
			ne(usageEntry.source, "import")
		);
		const where = data.tool ? and(mine, eq(usageEntry.tool, data.tool)) : mine;

		const [entries, total, tools] = await db.batch([
			db
				.select(entryColumns)
				.from(usageEntry)
				.where(where)
				.orderBy(desc(usageEntry.date), desc(usageEntry.id))
				.limit(PAGE_SIZE)
				.offset((data.page - 1) * PAGE_SIZE),
			db
				.select({
					count: sql<number>`count(*)`,
					energyWh: sql<number>`coalesce(sum(${energyWh}), 0)`,
				})
				.from(usageEntry)
				.where(where),
			db
				.selectDistinct({ tool: usageEntry.tool })
				.from(usageEntry)
				.where(mine)
				.orderBy(usageEntry.tool),
		]);

		return {
			entries,
			total: total[0].count,
			energyWh: total[0].energyWh,
			pages: Math.max(1, Math.ceil(total[0].count / PAGE_SIZE)),
			tools: tools.map((t) => t.tool),
		};
	});

/** Removes all usage data but keeps the account. */
export const deleteMyUsage = async () =>
	await runAction(async () => {
		const context = await limitWrites();
		const db = usageDb(context.shard);
		await db.batch([
			db.delete(usageEntry).where(eq(usageEntry.userId, context.userId)),
			db.delete(chatImport).where(eq(chatImport.userId, context.userId)),
		]);
	});
