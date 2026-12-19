import { DEFAULT_GRID } from "#/lib/impact";

/** What someone has chosen in Settings, and the role on Insights. */
export interface UserSettings {
	grid: string;
	monthlyBudgetWh: number | null;
	/** What they mainly use AI for (src/lib/role.ts), once they say */
	role: string | null;
}

/** What a user without saved settings gets. */
export const DEFAULT_SETTINGS: UserSettings = {
	grid: DEFAULT_GRID,
	monthlyBudgetWh: null,
	role: null,
};
