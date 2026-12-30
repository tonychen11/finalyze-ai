'use client';

import React from 'react';
import { AnalysisResult } from '@/types';
import CategoryPieChart from './CategoryPieChart';
import SpendingBarChart from './SpendingBarChart';
import InsightsList from './InsightsList';

interface DashboardProps {
  result: AnalysisResult;
  onReset: () => void;
}

const StatCard: React.FC<{ title: string; value: string | number; }> = ({ title, value }) => (
    <div style={{
      padding: '24px',
      borderRadius: '16px',
      transition: 'all 0.3s ease',
      cursor: 'default',
      backgroundColor: 'var(--card-bg)',
      boxShadow: 'var(--shadow)',
      border: '1px solid var(--card-border)'
    }}
   
    onMouseEnter={(e) => {
      e.currentTarget.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.10)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.boxShadow = 'var(--shadow)';
    }}>
        <p style={{ fontSize: '12px', margin: '0 0 8px 0', fontWeight: '600', letterSpacing: '0.8px', textTransform: 'uppercase', }} className="text-muted">{title}</p>
        <p style={{ fontSize: '30px', fontWeight: '700', color: 'var(--text)', margin: 0, letterSpacing: '-0.5px', fontVariantNumeric: 'tabular-nums' }}>{value}</p>
    </div>
);


const Dashboard: React.FC<DashboardProps> = ({ result, onReset }) => {
  const topCategory = [...result.categorySpending].sort((a, b) => b.value - a.value)[0];

  return (
    <div style={{ animation: 'fadeIn 0.3s ease-in', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <h2 style={{ fontSize: '44px', fontWeight: '400', margin: 0, lineHeight: 1.1, fontFamily: 'var(--font-display), Georgia, serif' }} className="text-ink">Financial Dashboard</h2>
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
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--accent-strong)';
                  e.currentTarget.style.boxShadow = '0 6px 16px color-mix(in srgb, var(--accent) 25%, transparent)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--accent)';
                  e.currentTarget.style.boxShadow = '0 4px 12px color-mix(in srgb, var(--accent) 15%, transparent)';
                }}
            >
                Analyze Another
            </button>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
            <StatCard title="Total Spending" value={`$${result.totalSpending.toFixed(2)}`} />
            <StatCard title="Transactions" value={result.transactionCount} />
            <StatCard title="Top Category" value={topCategory?.name || 'N/A'} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px', gridAutoFlow: 'dense' }}>
            <div style={{ gridColumn: 'span 1', padding: '28px', borderRadius: '16px', boxShadow: 'var(--shadow)', border: '1px solid var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <h3 style={{ fontSize: '17px', fontWeight: '700', margin: '0 0 20px 0' }} className="text-ink">Spending by Category</h3>
                <CategoryPieChart data={result.categorySpending} categorizedTransactions={result.categorizedTransactions} />
            </div>
             <div style={{ gridColumn: 'span 1', padding: '28px', borderRadius: '16px', boxShadow: 'var(--shadow)', border: '1px solid var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <h3 style={{ fontSize: '17px', fontWeight: '700', margin: '0 0 20px 0' }} className="text-ink">Spending Trend</h3>
                <SpendingBarChart monthlyData={result.monthlySpending} dailyData={result.dailySpending} weeklyData={result.weeklySpending} />
            </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', alignItems: 'start' }}>
            <InsightsList title="AI Insights" items={result.aiSummary.insights} type="insight" />
            <InsightsList title="Recommendations" items={result.aiSummary.recommendations} type="recommendation" />
        </div>
    </div>
  );
};

export default Dashboard;
