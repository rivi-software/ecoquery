import type { Metadata } from "next";

import { unlisted } from "#/lib/site";

export const metadata: Metadata = unlisted("Reset password · EcoQuery");

export { ForgotPassword as default } from "./forgot-password-page";
