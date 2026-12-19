import type { Metadata } from "next";

import { requireSessionUser } from "#/server/session";

import { LogUsage } from "./log-page";

export const metadata: Metadata = { title: "Log usage · EcoQuery" };

const LogPage = async () => {
	await requireSessionUser();
	return <LogUsage />;
};

export default LogPage;
