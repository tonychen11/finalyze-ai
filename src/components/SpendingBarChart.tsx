import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { MonthlySpending, DailySpending, WeeklySpending } from '@/utils/csvParser';

interface SpendingBarChartProps {
  monthlyData: MonthlySpending[];
  dailyData: DailySpending[];
  weeklyData: WeeklySpending[];
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div style={{
              backgroundColor: 'var(--tooltip-bg)',
              padding: '12px 16px',
              borderRadius: '12px',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
              border: 'none'
            }}>
                <p style={{ margin: '0 0 4px 0', color: 'var(--text)', fontWeight: '500', fontSize: '16px' }}>{`${label}`}</p>
                <p style={{ margin: 0, color: 'var(--accent)', fontSize: '16px' }}>{`Spending: $${payload[0].value.toFixed(2)}`}</p>
            </div>
        );
    }
    return null;
};

const SpendingBarChart: React.FC<SpendingBarChartProps> = ({ monthlyData, dailyData, weeklyData }) => {
  const hasDailyData = dailyData.length > 0;
  const hasWeeklyData = weeklyData.length > 0;

  // Default to 'month' when daily data is unavailable (e.g. combined "All Periods" view)
  const defaultPeriod = hasDailyData ? 'day' : 'month';
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>(defaultPeriod);

  // Available tabs based on which data exists
  const availablePeriods = (['day', 'week', 'month'] as const).filter((p) => {
    if (p === 'day') return hasDailyData;
    if (p === 'week') return hasWeeklyData;
    return true; // month always available
  });

  // If current selection has no data (e.g. switched from single period to All), fall back
  const effectivePeriod = availablePeriods.includes(period) ? period : 'month';

  const getData = () => {
    switch (effectivePeriod) {
      case 'day':
        return dailyData;
      case 'week':
        return weeklyData;
      case 'month':
        return monthlyData;
    }
  };

  const data = getData();

  // Smart label display: show very few labels to avoid crowding
  // Focus on first, last, and key interval labels
  const getSmartLabelInterval = () => {
    const dataLength = data.length;
    if (dataLength <= 7) return 1; // Show all for small datasets
    if (dataLength <= 15) return 2; // Every 2nd
    if (dataLength <= 30) return 5; // Every 5th (6 labels max)
    return 7; // Every 7th (4-5 labels max)
  };

  const labelInterval = getSmartLabelInterval();

  const SmartXAxis = (props: any) => {
    const { x, y, payload } = props;
    const index = data.findIndex((d) => d.name === payload.value);
    const shouldShow = index % labelInterval === 0;
    
    if (!shouldShow) {
      return null;
    }
    
    return (
      <text
        x={x}
        y={y}
        fill="var(--faint)"
        fontSize="13px"
        textAnchor="middle"
        dy={4}
      >
        {payload.value}
      </text>
    );
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Toggle Buttons — hidden when only month is available */}
      {availablePeriods.length > 1 && (
      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        marginBottom: '24px',
        justifyContent: 'center'
      }}>
        {availablePeriods.map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: effectivePeriod === p ? 'var(--accent)' : 'var(--track)',
              color: effectivePeriod === p ? 'var(--accent-contrast)' : 'var(--body)',
              fontWeight: effectivePeriod === p ? '600' : '500',
              cursor: 'pointer',
              fontSize: '14px',
              transition: 'all 0.2s ease',
              textTransform: 'capitalize',
            }}
          >
            {p}
          </button>
        ))}
      </div>
      )}

      {/* Chart */}
      <div style={{ width: '100%', height: 500, paddingTop: '40px' }}>
        <ResponsiveContainer>
          <BarChart
            data={data as any}
            margin={{
              top: 10,
              right: 20,
              left: 0,
              bottom: 5,
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="name" tick={<SmartXAxis />} stroke="var(--border)" interval={0} />
            <YAxis tick={{ fill: 'var(--faint)', fontSize: '14px' }} stroke="var(--border)" />
            <Tooltip cursor={{fill: 'color-mix(in srgb, var(--accent) 5%, transparent)'}} content={<CustomTooltip />} />
            <Bar dataKey="spending" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default SpendingBarChart;
