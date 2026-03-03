'use client';

import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { CategoryTrend } from '@/types';

interface TrendBarChartProps {
  categoryTrends: CategoryTrend[];
  periodLabels: string[];
}

const COLORS = [
  '#2563eb',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    // Sort tooltip entries by value descending
    const sorted = [...payload].sort((a: any, b: any) => b.value - a.value);
    return (
      <div
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          padding: '12px 16px',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
          border: 'none',
          maxWidth: '260px',
        }}
      >
        <p
          style={{
            margin: '0 0 8px 0',
            color: '#1f2937',
            fontWeight: '600',
            fontSize: '14px',
          }}
        >
          {label}
        </p>
        {sorted.map((entry: any, idx: number) => (
          <p
            key={idx}
            style={{
              margin: '2px 0',
              color: entry.color,
              fontSize: '13px',
            }}
          >
            {entry.name}: ${entry.value.toFixed(2)}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const TrendBarChart: React.FC<TrendBarChartProps> = ({
  categoryTrends,
  periodLabels,
}) => {
  // Fixed top 5 categories by biggest movers
  const TOP_N = 5;
  const visibleTrends = categoryTrends.slice(0, TOP_N);

  // Transform data: each data point = one period, with category keys
  const chartData = periodLabels.map((period) => {
    const entry: any = { period };
    for (const trend of visibleTrends) {
      const match = trend.periods.find((p) => p.period === period);
      entry[trend.category] = match?.value || 0;
    }
    return entry;
  });

  // Shorten period labels for X axis (e.g., "January 2025" → "Jan 25")
  const shortLabel = (label: string): string => {
    const d = new Date(label);
    if (isNaN(d.getTime())) return label;
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };

  return (
    <div style={{ width: '100%' }}>
      <div style={{ width: '100%', height: 400 }}>
        <ResponsiveContainer>
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
            <XAxis
              dataKey="period"
              tickFormatter={shortLabel}
              tick={{ fill: '#9ca3af', fontSize: '13px' }}
              stroke="#f0f0f0"
            />
            <YAxis tick={{ fill: '#9ca3af', fontSize: '13px' }} stroke="#f0f0f0" />
            <Tooltip content={<CustomTooltip />} />
            {visibleTrends.map((trend, i) => (
              <Line
                key={trend.category}
                type="monotone"
                dataKey={trend.category}
                stroke={COLORS[i % COLORS.length]}
                strokeWidth={2.5}
                dot={{ r: 4, fill: COLORS[i % COLORS.length], strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Custom legend matching bar order */}
      <div
        style={{
          display: 'flex',
          gap: '16px',
          justifyContent: 'center',
          flexWrap: 'wrap',
          paddingTop: '12px',
          fontSize: '13px',
        }}
      >
        {visibleTrends.map((trend, i) => (
          <div key={trend.category} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '2px',
                backgroundColor: COLORS[i % COLORS.length],
                display: 'inline-block',
              }}
            />
            <span className="text-slate-600 dark:text-slate-300">{trend.category}</span>
          </div>
        ))}
      </div>

      {/* Change badges */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          marginTop: '16px',
          justifyContent: 'center',
        }}
      >
        {visibleTrends.map((trend) => {
          const isUp = trend.changePercent > 0;
          const isFlat = trend.changePercent === 0;
          return (
            <span
              key={trend.category}
              style={{
                padding: '6px 14px',
                borderRadius: '20px',
                fontSize: '13px',
                fontWeight: '500',
                backgroundColor: isFlat
                  ? '#f1f5f9'
                  : isUp
                    ? 'rgba(239, 68, 68, 0.08)'
                    : 'rgba(16, 185, 129, 0.08)',
                color: isFlat ? '#64748b' : isUp ? '#dc2626' : '#059669',
                border: `1px solid ${isFlat ? '#e2e8f0' : isUp ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'}`,
              }}
            >
              {trend.category}{' '}
              {isFlat ? '—' : isUp ? '↑' : '↓'}{' '}
              {Math.abs(trend.changePercent).toFixed(1)}%
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default TrendBarChart;
