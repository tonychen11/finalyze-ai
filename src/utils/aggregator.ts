/**
 * Aggregates per-file AI analysis results into a unified multi-period view.
 * All math is done deterministically in TypeScript — no AI needed here.
 */

import {
  CategorySpending,
  MonthlySpending,
  CategoryTrend,
  SingleFileResult,
  MultiFileAnalysisResult,
  CategorizedTransactions,
  AISummary,
} from '@/types';

/**
 * Derive a chronological period label from the earliest transaction month in a
 * monthlySpending array (e.g. "January 2025").  Falls back to the fileName.
 */
export function derivePeriodLabel(
  monthlySpending: MonthlySpending[],
  fallback: string
): string {
  if (monthlySpending.length === 0) return fallback;

  // monthlySpending names look like "January 2025", "February 2025", etc.
  // Pick the earliest one after sorting chronologically.
  const sorted = [...monthlySpending].sort((a, b) => {
    const da = new Date(a.name);
    const db = new Date(b.name);
    return da.getTime() - db.getTime();
  });

  return sorted[0].name;
}

/**
 * Sort SingleFileResult[] chronologically by their periodLabel.
 */
function sortChronologically(results: SingleFileResult[]): SingleFileResult[] {
  return [...results].sort((a, b) => {
    const da = new Date(a.periodLabel);
    const db = new Date(b.periodLabel);
    return da.getTime() - db.getTime();
  });
}

/**
 * Merge per-file results into a single MultiFileAnalysisResult.
 * The `trendSummary` will be a placeholder — the caller is responsible for
 * replacing it with the AI-generated synthesis.
 */
export function aggregateResults(
  fileResults: SingleFileResult[]
): Omit<MultiFileAnalysisResult, 'trendSummary'> {
  const sorted = sortChronologically(fileResults);
  const periodLabels = sorted.map((r) => r.periodLabel);

  // ── Combined category spending ────────────────────────────────────────
  const categoryMap = new Map<string, number>();
  for (const fr of sorted) {
    for (const cs of fr.categorySpending) {
      categoryMap.set(cs.name, (categoryMap.get(cs.name) || 0) + cs.value);
    }
  }
  const combinedCategorySpending: CategorySpending[] = Array.from(
    categoryMap.entries()
  )
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
    .sort((a, b) => b.value - a.value);

  // ── Combined categorized transactions ─────────────────────────────────
  const combinedCategorizedTransactions: CategorizedTransactions = {};
  for (const fr of sorted) {
    for (const [category, txns] of Object.entries(fr.categorizedTransactions || {})) {
      if (!combinedCategorizedTransactions[category]) {
        combinedCategorizedTransactions[category] = [];
      }
      combinedCategorizedTransactions[category].push(...txns);
    }
  }

  // ── Category trends ───────────────────────────────────────────────────
  // Collect every category that appears in any period
  const allCategories = new Set<string>();
  for (const fr of sorted) {
    for (const cs of fr.categorySpending) {
      allCategories.add(cs.name);
    }
  }

  const categoryTrends: CategoryTrend[] = [];
  for (const category of allCategories) {
    const periods: { period: string; value: number }[] = [];
    for (const fr of sorted) {
      const found = fr.categorySpending.find((c) => c.name === category);
      periods.push({
        period: fr.periodLabel,
        value: found ? Math.round(found.value * 100) / 100 : 0,
      });
    }

    const first = periods[0]?.value || 0;
    const last = periods[periods.length - 1]?.value || 0;
    const changePercent =
      first > 0 ? Math.round(((last - first) / first) * 10000) / 100 : 0;

    categoryTrends.push({ category, periods, changePercent });
  }

  // Sort by absolute change descending (biggest movers first)
  categoryTrends.sort(
    (a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)
  );

  // ── Combined monthly spending ─────────────────────────────────────────
  const monthlyMap = new Map<string, number>();
  for (const fr of sorted) {
    for (const ms of fr.monthlySpending) {
      monthlyMap.set(ms.name, (monthlyMap.get(ms.name) || 0) + ms.spending);
    }
  }
  const combinedMonthlySpending: MonthlySpending[] = Array.from(
    monthlyMap.entries()
  )
    .map(([name, spending]) => ({ name, spending: Math.round(spending * 100) / 100 }))
    .sort((a, b) => {
      const da = new Date(a.name);
      const db = new Date(b.name);
      return da.getTime() - db.getTime();
    });

  // ── Grand totals ──────────────────────────────────────────────────────
  const totalSpending = Math.round(
    sorted.reduce((sum, fr) => sum + fr.totalSpending, 0) * 100
  ) / 100;
  const transactionCount = sorted.reduce(
    (sum, fr) => sum + fr.transactionCount,
    0
  );

  return {
    perFile: sorted,
    combinedCategorySpending,
    combinedCategorizedTransactions,
    categoryTrends,
    combinedMonthlySpending,
    totalSpending,
    transactionCount,
    periodLabels,
  };
}

/**
 * Build a compact JSON summary of the aggregated data that can be sent to
 * Gemini for the trend-synthesis prompt.  Keeps token count low by omitting
 * daily/weekly data and limiting precision.
 */
export function buildSynthesisSummary(
  agg: Omit<MultiFileAnalysisResult, 'trendSummary'>
): string {
  const summary = {
    periodLabels: agg.periodLabels,
    perPeriod: agg.perFile.map((f) => ({
      period: f.periodLabel,
      totalSpending: f.totalSpending,
      transactionCount: f.transactionCount,
      topCategories: f.categorySpending.slice(0, 5),
    })),
    categoryTrends: agg.categoryTrends.slice(0, 8).map((t) => ({
      category: t.category,
      firstPeriod: t.periods[0]?.value,
      lastPeriod: t.periods[t.periods.length - 1]?.value,
      changePercent: t.changePercent,
    })),
    grandTotal: agg.totalSpending,
    grandTransactionCount: agg.transactionCount,
  };

  return JSON.stringify(summary, null, 0);
}
