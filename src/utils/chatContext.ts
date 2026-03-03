/**
 * Builds a compact, human-readable context string from the analysis result
 * that gets sent to Gemini alongside each chat message. Also generates
 * smart suggested prompts based on the data.
 */

import {
  MultiFileAnalysisResult,
  SuggestedPrompt,
  ClickContext,
} from '@/types';

/**
 * Serialize the full analysis result into a compact string for the AI.
 * Keeps token count low (~1-2K tokens) while giving the model everything
 * it needs to answer cross-period, cross-category questions.
 */
export function buildChatContext(result: MultiFileAnalysisResult): string {
  const lines: string[] = [];

  // Overview
  lines.push(`=== FINANCIAL ANALYSIS CONTEXT ===`);
  lines.push(
    `${result.perFile.length} periods analyzed: ${result.periodLabels.join(', ')}`
  );
  lines.push(
    `Grand total: $${result.totalSpending.toFixed(2)} across ${result.transactionCount} transactions`
  );
  lines.push('');

  // Combined category totals
  lines.push('--- Combined Category Spending ---');
  for (const cat of result.combinedCategorySpending) {
    lines.push(`  ${cat.name}: $${cat.value.toFixed(2)}`);
  }
  lines.push('');

  // Category trends (top movers)
  lines.push('--- Category Trends (first → last period) ---');
  for (const trend of result.categoryTrends.slice(0, 8)) {
    const first = trend.periods[0]?.value || 0;
    const last = trend.periods[trend.periods.length - 1]?.value || 0;
    const dir = trend.changePercent > 0 ? '↑' : trend.changePercent < 0 ? '↓' : '—';
    lines.push(
      `  ${trend.category}: $${first.toFixed(2)} → $${last.toFixed(2)} (${dir} ${Math.abs(trend.changePercent).toFixed(1)}%)`
    );
  }
  lines.push('');

  // Per-period summaries
  lines.push('--- Per-Period Breakdown ---');
  for (const pf of result.perFile) {
    lines.push(`[${pf.periodLabel}] Total: $${pf.totalSpending.toFixed(2)}, ${pf.transactionCount} txns`);
    const top5 = [...pf.categorySpending].sort((a, b) => b.value - a.value).slice(0, 5);
    for (const cat of top5) {
      lines.push(`    ${cat.name}: $${cat.value.toFixed(2)}`);

      // Include top merchants if available
      const txns = pf.categorizedTransactions?.[cat.name];
      if (txns && txns.length > 0) {
        const topMerchants = [...txns].sort((a, b) => b.amount - a.amount).slice(0, 3);
        const merchantStr = topMerchants.map((t) => `${t.name} $${t.amount.toFixed(2)}`).join(', ');
        lines.push(`      Merchants: ${merchantStr}`);
      }
    }
    if (pf.aiSummary.insights.length > 0) {
      lines.push(`  Insights: ${pf.aiSummary.insights.slice(0, 2).join('; ')}`);
    }
    lines.push('');
  }

  // Trend summary narrative
  if (result.trendSummary.summary) {
    lines.push('--- AI Trend Narrative ---');
    lines.push(result.trendSummary.summary);
    if (result.trendSummary.insights.length > 0) {
      lines.push('Key insights: ' + result.trendSummary.insights.join('; '));
    }
    if (result.trendSummary.recommendations.length > 0) {
      lines.push('Recommendations: ' + result.trendSummary.recommendations.join('; '));
    }
  }

  return lines.join('\n');
}

/**
 * Generate smart suggested prompts based on the analysis data.
 * These appear as clickable chips in the chat drawer.
 */
export function generateSuggestedPrompts(
  result: MultiFileAnalysisResult
): SuggestedPrompt[] {
  const prompts: SuggestedPrompt[] = [];

  // 1. Biggest mover
  const biggestMover = result.categoryTrends[0];
  if (biggestMover) {
    const dir = biggestMover.changePercent > 0 ? 'increased' : 'decreased';
    prompts.push({
      label: `${biggestMover.category} ${biggestMover.changePercent > 0 ? '↑' : '↓'} ${Math.abs(biggestMover.changePercent).toFixed(0)}%`,
      question: `Why has my ${biggestMover.category} spending ${dir} by ${Math.abs(biggestMover.changePercent).toFixed(1)}%? What merchants are driving this?`,
      clickContext: { type: 'trend', category: biggestMover.category },
    });
  }

  // 2. Top spending category
  const topCat = result.combinedCategorySpending[0];
  if (topCat) {
    prompts.push({
      label: `Break down ${topCat.name}`,
      question: `Break down my ${topCat.name} spending across all periods. Which merchants cost me the most?`,
      clickContext: { type: 'category', category: topCat.name },
    });
  }

  // 3. Investment readiness
  prompts.push({
    label: 'Am I ready to invest?',
    question: `Based on my spending patterns across all periods, how much could I realistically save and invest each month? What would you recommend?`,
  });

  // 4. Anomaly detection
  if (result.perFile.length > 1) {
    // Find the period with highest spending
    const maxPeriod = result.perFile.reduce((max, pf) =>
      pf.totalSpending > max.totalSpending ? pf : max
    );
    prompts.push({
      label: `${maxPeriod.periodLabel} spike`,
      question: `My spending was highest in ${maxPeriod.periodLabel} at $${maxPeriod.totalSpending.toFixed(2)}. What drove this spike and how can I prevent it?`,
      clickContext: { type: 'trend', period: maxPeriod.periodLabel },
    });
  }

  // 5. Actionable savings
  prompts.push({
    label: 'Where can I cut costs?',
    question: `Looking at all my spending data, what are the top 3 specific, actionable ways I could reduce my monthly expenses?`,
  });

  return prompts;
}

/**
 * Format a click context into a natural language prefix for the user's question.
 */
export function formatClickContext(ctx: ClickContext): string {
  switch (ctx.type) {
    case 'category':
      return `Regarding my ${ctx.category} spending${ctx.period ? ` in ${ctx.period}` : ''}: `;
    case 'trend':
      return ctx.category
        ? `About the trend in ${ctx.category}${ctx.period ? ` around ${ctx.period}` : ''}: `
        : ctx.period
          ? `About my spending in ${ctx.period}: `
          : '';
    case 'insight':
      return ctx.text ? `About this insight — "${ctx.text}": ` : '';
    case 'recommendation':
      return ctx.text ? `About this recommendation — "${ctx.text}": ` : '';
    default:
      return '';
  }
}
