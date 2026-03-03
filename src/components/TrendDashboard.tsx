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
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
      border: '1px solid var(--card-border)',
    }}
    className="dark:bg-slate-800 dark:border-slate-700 dark:shadow-lg"
    onMouseEnter={(e) => {
      e.currentTarget.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.10)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.06)';
    }}
  >
    <p
      style={{
        fontSize: '13px',
        margin: '0 0 8px 0',
        fontWeight: '500',
        letterSpacing: '0.3px',
      }}
      className="text-slate-600 dark:text-slate-400"
    >
      {title}
    </p>
    <p
      style={{ fontSize: '32px', fontWeight: '600', color: '#2563eb', margin: 0 }}
      className="dark:text-blue-400"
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
          flexDirection: 'column',
          gap: '16px',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <h2
          style={{
            fontSize: '32px',
            fontWeight: '700',
            margin: 0,
            letterSpacing: '-0.5px',
          }}
          className="text-slate-900 dark:text-white"
        >
          Financial Dashboard
          {result.perFile.length > 1 && (
            <span
              style={{
                fontSize: '16px',
                fontWeight: '500',
                marginLeft: '12px',
                color: '#64748b',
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
            backgroundColor: '#2563eb',
            color: '#ffffff',
            fontWeight: '500',
            borderRadius: '10px',
            border: 'none',
            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.15)',
            cursor: 'pointer',
            fontSize: '14px',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#1d4ed8';
            e.currentTarget.style.boxShadow =
              '0 6px 16px rgba(37, 99, 235, 0.25)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#2563eb';
            e.currentTarget.style.boxShadow =
              '0 4px 12px rgba(37, 99, 235, 0.15)';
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
              borderRadius: '10px',
              border: 'none',
              backgroundColor: isShowingAll ? '#2563eb' : '#e5e7eb',
              color: isShowingAll ? 'white' : '#374151',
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
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: isActive ? '#2563eb' : '#e5e7eb',
                  color: isActive ? 'white' : '#374151',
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
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
          className="dark:bg-slate-800 dark:border-slate-700"
        >
          <h3
            style={{
              fontSize: '22px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-slate-900 dark:text-white"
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
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
          className="dark:bg-slate-800 dark:border-slate-700"
        >
          <h3
            style={{
              fontSize: '22px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-slate-900 dark:text-white"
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
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
            border: '1px solid var(--card-border)',
            backgroundColor: 'var(--card-bg)',
          }}
          className="dark:bg-slate-800 dark:border-slate-700"
        >
          <h3
            style={{
              fontSize: '22px',
              fontWeight: '700',
              margin: '0 0 20px 0',
            }}
            className="text-slate-900 dark:text-white"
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
