"use client";

import { useSuspenseQuery } from "@tanstack/react-query";

import { useUser } from "#/components/session";
import { gridIntensity } from "#/lib/impact";
import { settingsQuery } from "#/lib/queries";

/** The signed-in user's saved preferences. */
export const useSettings = () =>
	useSuspenseQuery(settingsQuery(useUser().id)).data;

/** gCO2e per kWh for the carbon assumption the user picked in Settings. */
export const useGridIntensity = () => gridIntensity(useSettings().grid);
