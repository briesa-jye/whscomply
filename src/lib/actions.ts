import type { RiskLevel } from "./data";
import { addDays } from "./data";

/** Days to fix something, by how bad it could be. A higher risk is chased sooner. */
export const DAYS_TO_FIX: Record<RiskLevel, number> = { Extreme: 1, High: 3, Medium: 14, Low: 30 };

/** The date a corrective action is due, set from the risk of what it fixes. */
export const dueByRisk = (level: RiskLevel | undefined, from?: string) => addDays(DAYS_TO_FIX[level ?? "Medium"], from);
