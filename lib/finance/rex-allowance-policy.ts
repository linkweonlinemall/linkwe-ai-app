import { getCurrentPeriodKey } from "./ai-usage-period";
import type { CommissionPlan } from "./commission";
import type { PlanLimits } from "./plan-limits";

const PREVIOUS_MONTHLY_REX_ALLOWANCE = { GROWTH: 300, PRO: 1000 } as const;
type IncludedUsagePolicy = { allowance: number; periodKey: string; changeNoticeDate: string | null };

export const REX_INCLUDED_USAGE_SCHEDULED_START_ON = "2027-01-11";

export function getRexIncludedUsageStartOn(value: string | undefined): string | null {
  const date = value === undefined ? REX_INCLUDED_USAGE_SCHEDULED_START_ON : value.trim();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

export function getRexIncludedUsagePolicy(
  plan: CommissionPlan,
  limits: Pick<PlanLimits, "aiMonthlyAllowance" | "aiLifetimeGiftAllowance">,
  planRenewsAt: Date | null,
  configuredStartOn: string | undefined,
  now: Date = new Date(),
): IncludedUsagePolicy {
  if (plan === "STARTER" || plan === "SERVICES") {
    return { allowance: limits.aiLifetimeGiftAllowance, periodKey: "starter-lifetime", changeNoticeDate: null };
  }

  const periodKey = getCurrentPeriodKey(planRenewsAt, now);
  const periodStart = periodKey.startsWith("renew-") ? periodKey.slice(6) : periodKey.slice(4) + "-01";
  const startOn = getRexIncludedUsageStartOn(configuredStartOn);
  const revised = startOn !== null && periodStart >= startOn;
  return {
    periodKey,
    allowance: revised ? limits.aiMonthlyAllowance : PREVIOUS_MONTHLY_REX_ALLOWANCE[plan],
    changeNoticeDate: revised ? null : startOn,
  };
}

export function rexIncludedRemainingPercent(allowance: number, remaining: number): number {
  if (allowance <= 0 || remaining <= 0) return 0;
  return Math.max(1, Math.min(100, Math.round(remaining * 100 / allowance)));
}
