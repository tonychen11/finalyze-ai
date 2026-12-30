'use client';

import React, { useState } from 'react';
import { MultiFileAnalysisResult, ClickContext } from '@/types';
import CategoryPieChart from './CategoryPieChart';
import SpendingBarChart from './SpendingBarChart';
import TrendBarChart from './TrendBarChart';
import InsightsList from './InsightsList';
import ChatDrawer from './ChatDrawer';

interface TrendDashboardProps {
  result: MultiFileAnalysisResult;
  onReset: () => void;
}

const StatCard: React.FC<{ title: string; value: string | number }> = ({
  title,
  value,
}) => (
  <div
    style={{
      padding: '24px',
      borderRadius: '16px',
      transition: 'all 0.3s ease',
      cursor: 'default',
      backgroundColor: 'var(--card-bg)',
      boxShadow: 'var(--shadow)',
      border: '1px solid var(--card-border)',
    }}
   
    onMouseEnter={(e) => {
      e.currentTarget.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.10)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.boxShadow = 'var(--shadow)';
    }}
  >
    <p
      style={{
        fontSize: '12px',
        margin: '0 0 8px 0',
        fontWeight: '600',
        letterSpacing: '0.8px', textTransform: 'uppercase',
      }}
      className="text-muted"
    >
      {title}
    </p>
    <p
      style={{ fontSize: '30px', fontWeight: '700', color: 'var(--text)', margin: 0, letterSpacing: '-0.5px', fontVariantNumeric: 'tabular-nums' }}
     
    >
      {value}
    </p>
  </div>
);

const TrendDashboard: React.FC<TrendDashboardProps> = ({ result, onReset }) => {
  const [selectedPeriodIdx, setSelectedPeriodIdx] = useState<number | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<{ text: string; clickContext?: ClickContext } | null>(null);

  const topCategory = [...result.combinedCategorySpending].sort(
    (a, b) => b.value - a.value
  )[0];

  // Determine which data to show: combined or a single period
  const isShowingAll = selectedPeriodIdx === null;
  const activePeriod = selectedPeriodIdx !== null ? result.perFile[selectedPeriodIdx] : null;

  // For the spending bar chart, show combined monthly when "All" is selected
  const monthlyData = isShowingAll
    ? result.combinedMonthlySpending
    : (activePeriod?.monthlySpending || []);
  const dailyData = isShowingAll ? [] : (activePeriod?.dailySpending || []);
  const weeklyData = isShowingAll ? [] : (activePeriod?.weeklySpending || []);
  const categoryData = isShowingAll
    ? result.combinedCategorySpending
    : (activePeriod?.categorySpending || []);
  const categorizedTransactions = isShowingAll
    ? result.combinedCategorizedTransactions
    : (activePeriod?.categorizedTransactions || {});

  const aiSummary = isShowingAll ? result.trendSummary : (activePeriod?.aiSummary || result.trendSummary);

  return (
    <>
    <div
      style={{
        animation: 'fadeIn 0.3s ease-in',
        display: 'flex',
        flexDirection: 'column',
        gap: '32px',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '16px',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h2
          style={{
            fontSize: '44px',
            fontWeight: '400',
            margin: 0,
            lineHeight: 1.1,
            fontFamily: 'var(--font-display), Georgia, serif',
          }}
          className="text-ink"
        >
          Financial Dashboard
          {result.perFile.length > 1 && (
            <span
              style={{
                fontSize: '15px',
                fontWeight: '500',
                marginLeft: '12px',
                fontFamily: 'var(--font-sans), system-ui, sans-serif',
                color: 'var(--muted)',
              }}
            >
              · {result.perFile.length} periods
            </span>
          )}
        </h2>
        <button
          onClick={onReset}
          style={{
            paddingLeft: '24px',
            paddingRight: '24px',
            paddingTop: '10px',
            paddingBottom: '10px',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
            fontWeight: '500',
            borderRadius: '10px',
            border: 'none',
            boxShadow: '0 4px 12px color-mix(in srgb, var(--accent) 15%, transparent)',
            cursor: 'pointer',
            fontSize: '14px',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--accent-strong)';
            e.currentTarget.style.boxShadow =
              '0 6px 16px color-mix(in srgb, var(--accent) 25%, transparent)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--accent)';
            e.currentTarget.style.boxShadow =
              '0 4px 12px color-mix(in srgb, var(--accent) 15%, transparent)';
          }}
        >
          Analyze Again
        </button>
      </div>

      {/* Period selector (only when multiple files) */}
      {result.perFile.length > 1 && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <button
            onClick={() => setSelectedPeriodIdx(null)}
            style={{
              padding: '8px 18px',
              borderRadius: '999px',
              border: '1px solid var(--border)',
              backgroundColor: isShowingAll ? 'var(--accent)' : 'var(--surface)',
              color: isShowingAll ? 'var(--accent-contrast)' : 'var(--body)',
              fontWeight: isShowingAll ? '600' : '500',
              cursor: 'pointer',
              fontSize: '14px',
              transition: 'all 0.2s ease',
            }}
          >
            All Periods
          </button>
          {result.perFile.map((pf, idx) => {
            const isActive = selectedPeriodIdx === idx;
            // Shorten label
            const d = new Date(pf.periodLabel);
            const label = isNaN(d.getTime())
              ? pf.periodLabel
              : d.toLocaleDateString('en-US', {
                  month: 'short',
                  year: '2-digit',
                });
            return (
              <button
                key={idx}
                onClick={() => setSelectedPeriodIdx(idx)}
                style={{
                  padding: '8px 18px',
                  borderRadius: '999px',
                  border: '1px solid var(--border)',
                  backgroundColor: isActive ? 'var(--accent)' : 'var(--surface)',
                  color: isActive ? 'var(--accent-contrast)' : 'var(--body)',
                  fontWeight: isActive ? '600' : '500',
                  cursor: 'pointer',
                  fontSize: '14px',
                  transition: 'all 0.2s ease',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Stat cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '20px',
        }}
      >
        <StatCard
          title={isShowingAll ? 'Total Spending (All)' : 'Period Spending'}
          value={`$${(isShowingAll ? result.totalSpending : activePeriod?.totalSpending || 0).toFixed(2)}`}
        />
        <StatCard
          title="Transactions"
          value={
            isShowingAll
              ? result.transactionCount
              : activePeriod?.transactionCount || 0
          }
        />
        <StatCard
          title="Top Category"
          value={
            isShowingAll
              ? topCategory?.name || 'N/A'
              : [...(activePeriod?.categorySpending || [])].sort(
                  (a, b) => b.value - a.value
                )[0]?.name || 'N/A'
          }
        />
        {result.perFile.length > 1 && (
          <StatCard title="Periods Analyzed" value={result.perFile.length} />
        )}
      </div>

      {/* Trend chart (only when multi-file and "All" selected) */}
      {result.perFile.length > 1 && isShowingAll && (
        <div
          style={{
            padding: '28px',
            borderRadius: '16px',
            boxShadow: 'var(--shadow)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
         
        >
          <h3
            style={{
              fontSize: '17px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-ink"
          >
            Category Trends Across Periods
          </h3>
          <TrendBarChart
            categoryTrends={result.categoryTrends}
            periodLabels={result.periodLabels}
          />
        </div>
      )}

      {/* Charts row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))',
          gap: '20px',
          gridAutoFlow: 'dense',
        }}
      >
        <div
          style={{
            gridColumn: 'span 1',
            padding: '28px',
            borderRadius: '16px',
            boxShadow: 'var(--shadow)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
         
        >
          <h3
            style={{
              fontSize: '17px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-ink"
          >
            {isShowingAll ? 'Combined Spending by Category' : 'Spending by Category'}
          </h3>
          <CategoryPieChart
            data={categoryData}
            categorizedTransactions={categorizedTransactions}
            onAskAbout={(category) =>
              setPendingQuestion({
                text: `Tell me more about my ${category} spending. What are the biggest drivers and how can I reduce it?`,
                clickContext: { type: 'category', category },
              })
            }
          />
        </div>
        <div
          style={{
            gridColumn: 'span 1',
            padding: '28px',
            borderRadius: '16px',
            boxShadow: 'var(--shadow)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
         
        >
          <h3
            style={{
              fontSize: '17px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-ink"
          >
            {isShowingAll ? 'Monthly Spending Overview' : 'Spending Trend'}
          </h3>
          <SpendingBarChart
            monthlyData={monthlyData}
            dailyData={dailyData}
            weeklyData={weeklyData}
          />
        </div>
      </div>

      {/* AI Insights */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '20px',
          alignItems: 'start',
        }}
      >
        <InsightsList
          title={isShowingAll && result.perFile.length > 1 ? 'Trend Insights' : 'AI Insights'}
          items={aiSummary.insights}
          type="insight"
          onAskAbout={(text) =>
            setPendingQuestion({
              text: `Expand on this insight: "${text}". What should I do about it?`,
              clickContext: { type: 'insight', text },
            })
          }
        />
        <InsightsList
          title="Recommendations"
          items={aiSummary.recommendations}
          type="recommendation"
          onAskAbout={(text) =>
            setPendingQuestion({
              text: `How exactly should I implement this recommendation: "${text}"? Give me specific steps.`,
              clickContext: { type: 'recommendation', text },
            })
          }
        />
      </div>
    </div>

    {/* Chat Drawer — outside animated div so position:fixed works reliably */}
    <ChatDrawer
      result={result}
      pendingQuestion={pendingQuestion}
      onPendingHandled={() => setPendingQuestion(null)}
    />
    </>
  );
};

export default TrendDashboard;
