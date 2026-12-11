import { getCurrentPeriodKey } from "@/lib/finance/ai-usage-period";
import { getRexIncludedUsagePolicy, rexIncludedRemainingPercent } from "@/lib/finance/rex-allowance-policy";
import { getStorePlan } from "@/lib/finance/store-plan";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type AIUsageStoreInput = {
  id: string;
  subscriptionPlan: string | null;
  subscriptionStatus?: string | null;
  planRenewsAt: Date | null;
  aiTopupCreditsRemaining: number;
};

function usagePolicy(store: AIUsageStoreInput) {
  const { plan, limits } = getStorePlan({
    subscriptionPlan: store.subscriptionPlan,
    subscriptionStatus: store.subscriptionStatus,
  });
  return getRexIncludedUsagePolicy(plan, limits, store.planRenewsAt, process.env.REX_INCLUDED_USAGE_START_ON);
}

export async function getAIUsageState(
  store: AIUsageStoreInput,
): Promise<{
  allowance: number;
  used: number;
  remaining: number;
  periodKey: string;
  topupRemaining: number;
  changeNoticeDate: string | null;
  remainingPercent: number;
}> {
  const { allowance, periodKey, changeNoticeDate } = usagePolicy(store);

  const row = await prisma.aIUsage.findUnique({
    where: {
      storeId_periodKey: { storeId: store.id, periodKey },
    },
    select: { count: true },
  });

  const used = row?.count ?? 0;
  const remaining = Math.max(0, allowance - used);

  return {
    allowance,
    used,
    remaining,
    remainingPercent: rexIncludedRemainingPercent(allowance, remaining),
    periodKey,
    topupRemaining: store.aiTopupCreditsRemaining,
    changeNoticeDate,
  };
}

export async function consumeAIUse(
  store: AIUsageStoreInput,
): Promise<
  | { ok: true; remainingPercent: number; usedTopup?: true }
  | { ok: false; reason: string; allowance: number; used: number }
> {
  const { allowance, periodKey } = usagePolicy(store);

  if (allowance > 0) {
    // Keep the limit check and increment in the same database statement. Without
    // this condition, concurrent requests near the limit can both pass a stale
    // read and either exceed the allowance or spend a top-up unnecessarily.
    const incremented = await prisma.aIUsage.updateMany({
      where: { storeId: store.id, periodKey, count: { lt: allowance } },
      data: { count: { increment: 1 } },
    });

    if (incremented.count === 1) {
      const updated = await prisma.aIUsage.findUniqueOrThrow({
        where: { storeId_periodKey: { storeId: store.id, periodKey } },
        select: { count: true },
      });
      return { ok: true, remainingPercent: rexIncludedRemainingPercent(allowance, allowance - updated.count) };
    }

    try {
      await prisma.aIUsage.create({
        data: { storeId: store.id, periodKey, count: 1 },
      });
      return { ok: true, remainingPercent: rexIncludedRemainingPercent(allowance, allowance - 1) };
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2002"
      ) {
        throw error;
      }

      // Another request created the period row between updateMany and create.
      // Retry the conditional increment once against that new row.
      const retried = await prisma.aIUsage.updateMany({
        where: { storeId: store.id, periodKey, count: { lt: allowance } },
        data: { count: { increment: 1 } },
      });
      if (retried.count === 1) {
        const updated = await prisma.aIUsage.findUniqueOrThrow({
          where: { storeId_periodKey: { storeId: store.id, periodKey } },
          select: { count: true },
        });
        return { ok: true, remainingPercent: rexIncludedRemainingPercent(allowance, allowance - updated.count) };
      }
    }
  }

  const spent = await prisma.store.updateMany({
    where: { id: store.id, aiTopupCreditsRemaining: { gt: 0 } },
    data: { aiTopupCreditsRemaining: { decrement: 1 } },
  });

  if (spent.count === 1) {
    return { ok: true, remainingPercent: 0, usedTopup: true };
  }

  const row = await prisma.aIUsage.findUnique({
    where: { storeId_periodKey: { storeId: store.id, periodKey } },
    select: { count: true },
  });

  return {
    ok: false,
    reason: "Your Rex capacity is empty. Refill Rex or upgrade your plan.",
    allowance,
    used: row?.count ?? 0,
  };
}

export async function recordAITokens(
  storeId: string,
  planRenewsAt: Date | null,
  promptTokens: number,
  completionTokens: number,
): Promise<void> {
  if (promptTokens <= 0 && completionTokens <= 0) return;
  const periodKey = getCurrentPeriodKey(planRenewsAt);
  await prisma.aIUsage.upsert({
    where: { storeId_periodKey: { storeId, periodKey } },
    create: {
      storeId,
      periodKey,
      count: 0,
      tokenPromptTotal: promptTokens,
      tokenCompletionTotal: completionTokens,
    },
    update: {
      tokenPromptTotal: { increment: promptTokens },
      tokenCompletionTotal: { increment: completionTokens },
    },
  });
}
