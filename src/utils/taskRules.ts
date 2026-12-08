export const ALLOWED_PROFIT_TIERS = [30, 40, 50, 60, 70, 80, 90, 100] as const;

export type ProfitTierPct = (typeof ALLOWED_PROFIT_TIERS)[number];

export interface TaskLevelRule {
  level: number;
  reviewRewardUsdt: number;
  paidDepositUsdt: number;
  profitPct: ProfitTierPct;
}

export interface ReviewSiteConfig {
  id: string;
  name: string;
  url: string;
  category: string;
  prompt: string;
  active: boolean;
}

export interface TaskSystemConfig {
  dailyTaskLimit: number;
  levelRules: TaskLevelRule[];
  reviewSites: ReviewSiteConfig[];
}

export const DEFAULT_TASK_CONFIG: TaskSystemConfig = {
  dailyTaskLimit: 25,
  levelRules: [
    {level: 0, reviewRewardUsdt: 1.5, paidDepositUsdt: 50, profitPct: 30},
    {level: 1, reviewRewardUsdt: 2.5, paidDepositUsdt: 100, profitPct: 40},
    {level: 2, reviewRewardUsdt: 4.0, paidDepositUsdt: 250, profitPct: 50},
    {level: 3, reviewRewardUsdt: 6.0, paidDepositUsdt: 500, profitPct: 60},
    {level: 4, reviewRewardUsdt: 9.0, paidDepositUsdt: 1000, profitPct: 80},
    {level: 5, reviewRewardUsdt: 12.0, paidDepositUsdt: 2000, profitPct: 100},
  ],
  reviewSites: [
    {
      id: 'site_1',
      name: 'AnchoragHash Pool Explorer',
      url: 'https://hashrate-explorer.anchoragcoin.io',
      category: 'Mining Analytics',
      prompt: 'Verify live SHA-256 pool uptime and node latency score.',
      active: true,
    },
    {
      id: 'site_2',
      name: 'FinTech Liquidity Radar',
      url: 'https://liquidity-radar.anchoragcoin.io',
      category: 'Market Depth',
      prompt: 'Review spot spread accuracy across BTC and ETH pairs.',
      active: true,
    },
    {
      id: 'site_3',
      name: 'BlockGuard Custody Audit',
      url: 'https://custody-audit.anchoragcoin.io',
      category: 'Security Portal',
      prompt: 'Inspect cold-storage multi-sig proof-of-reserves dashboard.',
      active: true,
    },
    {
      id: 'site_4',
      name: 'GreenMiner Hydro Grid',
      url: 'https://hydro-grid.anchoragcoin.io',
      category: 'Clean Energy',
      prompt: 'Rate mining farm PUE efficiency and renewable energy ratio.',
      active: true,
    },
  ],
};

export function normalizeProfitTier(value: number): ProfitTierPct {
  if (!Number.isFinite(value)) return 30;
  let closest: ProfitTierPct = 30;
  let minDiff = Infinity;
  for (const tier of ALLOWED_PROFIT_TIERS) {
    const diff = Math.abs(tier - value);
    if (diff < minDiff) {
      minDiff = diff;
      closest = tier;
    }
  }
  return closest;
}

/**
 * Every 3 website review tasks are followed by 1 paid deposit task:
 * Tasks 1-3 review, 4 paid, 5-7 review, 8 paid, ..., 24 paid, 25 review.
 */
export function isPaidTaskNumber(taskNumber: number): boolean {
  return Number.isInteger(taskNumber) && taskNumber > 0 && taskNumber % 4 === 0;
}

export function resolveUserTaskRule(params: {
  config: TaskSystemConfig;
  level: number;
  customPaidAmountUsdt?: number | null;
  customPaidProfitPct?: number | null;
}): {
  reviewRewardUsdt: number;
  paidDepositUsdt: number;
  profitPct: ProfitTierPct;
} {
  const rules =
    params.config.levelRules.length > 0
      ? params.config.levelRules
      : DEFAULT_TASK_CONFIG.levelRules;
  const sorted = [...rules].sort((a, b) => a.level - b.level);
  const exact = sorted.find((r) => r.level === params.level);
  const fallback =
    exact ??
    sorted.filter((r) => r.level <= params.level).pop() ??
    sorted[0];

  const paidDepositUsdt =
    typeof params.customPaidAmountUsdt === 'number' &&
    Number.isFinite(params.customPaidAmountUsdt) &&
    params.customPaidAmountUsdt > 0
      ? Number(params.customPaidAmountUsdt.toFixed(2))
      : fallback.paidDepositUsdt;

  const profitPct =
    typeof params.customPaidProfitPct === 'number' &&
    Number.isFinite(params.customPaidProfitPct)
      ? normalizeProfitTier(params.customPaidProfitPct)
      : normalizeProfitTier(fallback.profitPct);

  return {
    reviewRewardUsdt: Number(Math.max(0, fallback.reviewRewardUsdt).toFixed(2)),
    paidDepositUsdt,
    profitPct,
  };
}

export function calculatePaidTaskPayout(
  depositUsdt: number,
  profitPct: number,
): {
  principalUsdt: number;
  profitUsdt: number;
  totalReturnUsdt: number;
} {
  const principalUsdt = Number(Math.max(0, depositUsdt).toFixed(2));
  const safePct = normalizeProfitTier(profitPct);
  const profitUsdt = Number(((principalUsdt * safePct) / 100).toFixed(2));
  const totalReturnUsdt = Number((principalUsdt + profitUsdt).toFixed(2));
  return {principalUsdt, profitUsdt, totalReturnUsdt};
}

export function calculateCombinedWithdrawalSplit(params: {
  amount: number;
  spotUsdt: number;
  youtubeSalaryUsdt: number;
}): {
  valid: boolean;
  error?: string;
  fromSpotUsdt: number;
  fromSalaryUsdt: number;
  totalAvailable: number;
} {
  const spotUsdt = Number(Math.max(0, params.spotUsdt).toFixed(2));
  const salaryUsdt = Number(Math.max(0, params.youtubeSalaryUsdt).toFixed(2));
  const totalAvailable = Number((spotUsdt + salaryUsdt).toFixed(2));
  const amount = Number(params.amount.toFixed(2));

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      valid: false,
      error: 'Enter a valid withdrawal amount.',
      fromSpotUsdt: 0,
      fromSalaryUsdt: 0,
      totalAvailable,
    };
  }
  if (amount > totalAvailable) {
    return {
      valid: false,
      error: 'Withdrawal exceeds combined USDT + YouTube Task Salary balance.',
      fromSpotUsdt: 0,
      fromSalaryUsdt: 0,
      totalAvailable,
    };
  }

  const fromSpotUsdt = Number(Math.min(spotUsdt, amount).toFixed(2));
  const fromSalaryUsdt = Number(Math.max(0, amount - fromSpotUsdt).toFixed(2));

  return {
    valid: true,
    fromSpotUsdt,
    fromSalaryUsdt,
    totalAvailable,
  };
}

export function calculateExplicitWithdrawalBreakdown(params: {
  includeYoutubeSalary: boolean;
  youtubeSalaryUsdt: number;
  spotWithdrawalInput: number;
  spotBalanceUsdt: number;
}): {
  valid: boolean;
  error?: string;
  fromSalaryUsdt: number;
  fromSpotUsdt: number;
  totalWithdrawalUsdt: number;
} {
  const ytAvail = Number(Math.max(0, params.youtubeSalaryUsdt).toFixed(2));
  const spotAvail = Number(Math.max(0, params.spotBalanceUsdt).toFixed(2));
  const fromSalaryUsdt = params.includeYoutubeSalary ? ytAvail : 0;
  const rawSpot = Number.isFinite(params.spotWithdrawalInput) ? params.spotWithdrawalInput : 0;

  if (rawSpot < 0) {
    return {
      valid: false,
      error: 'Withdrawal amount cannot be negative.',
      fromSalaryUsdt,
      fromSpotUsdt: 0,
      totalWithdrawalUsdt: fromSalaryUsdt,
    };
  }

  const fromSpotUsdt = Number(rawSpot.toFixed(2));
  const totalWithdrawalUsdt = Number((fromSalaryUsdt + fromSpotUsdt).toFixed(2));

  if (fromSpotUsdt > spotAvail) {
    return {
      valid: false,
      error: `Withdrawal amount exceeds Spot USDT balance ($${spotAvail.toFixed(2)}).`,
      fromSalaryUsdt,
      fromSpotUsdt,
      totalWithdrawalUsdt,
    };
  }
  if (totalWithdrawalUsdt <= 0) {
    return {
      valid: false,
      error: 'Enter a withdrawal amount or include YouTube Task Salary.',
      fromSalaryUsdt,
      fromSpotUsdt,
      totalWithdrawalUsdt,
    };
  }

  return {
    valid: true,
    fromSalaryUsdt,
    fromSpotUsdt,
    totalWithdrawalUsdt,
  };
}

export function getTodayDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
