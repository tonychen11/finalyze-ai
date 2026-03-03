'use client';

import React, { useState, useCallback } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { CategorySpending, CategorizedTransactions } from '@/types';

interface CategoryPieChartProps {
  data: CategorySpending[];
  categorizedTransactions?: CategorizedTransactions;
  onAskAbout?: (category: string) => void;
}

const COLORS = ['#00BCD4', '#2196F3', '#3F51B5', '#673AB7', '#9C27B0', '#E91E63', '#FF5722', '#FF9800'];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div style={{
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        padding: '12px 16px',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        border: 'none'
      }}>
        <p style={{ margin: 0, fontSize: '16px', fontWeight: '500', color: '#1f2937' }}>
          {`${data.name}: $${data.value.toFixed(2)}`}
        </p>
      </div>
    );
  }
  return null;
};

/** Chevron that rotates when expanded */
const Chevron: React.FC<{ expanded: boolean }> = ({ expanded }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    style={{
      transition: 'transform 0.25s ease',
      transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
      flexShrink: 0,
    }}
  >
    <path
      d="M6 4L10 8L6 12"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CategoryPieChart: React.FC<CategoryPieChartProps> = ({ data, categorizedTransactions, onAskAbout }) => {
  const sortedData = [...data].sort((a, b) => b.value - a.value);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const hasTransactions = categorizedTransactions && Object.keys(categorizedTransactions).length > 0;

  const toggleCategory = useCallback((name: string) => {
    if (!hasTransactions) return;
    setExpandedCategory((prev) => (prev === name ? null : name));
  }, [hasTransactions]);

  // Handle clicking a pie slice
  const handlePieClick = useCallback((_: any, index: number) => {
    const name = sortedData[index]?.name;
    if (name) toggleCategory(name);
  }, [sortedData, toggleCategory]);

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Pie Chart */}
      <div style={{ width: '100%', height: 200, display: 'flex', justifyContent: 'center' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
            <Pie
              data={sortedData as any}
              cx="50%"
              cy="50%"
              labelLine={false}
              outerRadius={95}
              fill="#8884d8"
              dataKey="value"
              nameKey="name"
              stroke="none"
              onClick={handlePieClick}
              style={{ cursor: hasTransactions ? 'pointer' : 'default' }}
            >
              {sortedData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS[index % COLORS.length]}
                  opacity={expandedCategory && expandedCategory !== entry.name ? 0.4 : 1}
                  style={{ transition: 'opacity 0.25s ease' }}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Legend with expandable transactions */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
          paddingTop: '12px',
          borderTop: '1px solid #f0f0f0',
        }}
        className="dark:border-slate-700"
      >
        {sortedData.map((item, index) => {
          const isExpanded = expandedCategory === item.name;
          const transactions = categorizedTransactions?.[item.name] || [];
          const sortedTxns = [...transactions].sort((a, b) => b.amount - a.amount);
          const isClickable = hasTransactions && transactions.length > 0;

          return (
            <div key={`legend-${index}`}>
              {/* Category row */}
              <div
                onClick={() => isClickable && toggleCategory(item.name)}
                style={{
                  fontSize: '15px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  fontWeight: '400',
                  letterSpacing: '0.3px',
                  padding: '8px 8px',
                  borderRadius: '8px',
                  cursor: isClickable ? 'pointer' : 'default',
                  transition: 'background-color 0.15s ease',
                  backgroundColor: isExpanded ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                }}
                className={`text-slate-600 dark:text-slate-200 ${isClickable ? 'hover:bg-slate-100 dark:hover:bg-slate-700/50' : ''}`}
                onMouseEnter={(e) => {
                  if (isClickable && !isExpanded) {
                    e.currentTarget.style.backgroundColor = '';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isExpanded) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: '12px',
                    height: '12px',
                    backgroundColor: COLORS[index % COLORS.length],
                    borderRadius: '2px',
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1 }}>{item.name}</span>
                <span
                  style={{ fontWeight: '500', minWidth: '80px', textAlign: 'right' }}
                  className="text-slate-900 dark:text-slate-300"
                >
                  ${item.value.toFixed(2)}
                </span>
                {isClickable && (
                  <span className="text-slate-400 dark:text-slate-500">
                    <Chevron expanded={isExpanded} />
                  </span>
                )}
              </div>

              {/* Expandable transaction list */}
              <div
                style={{
                  overflow: 'hidden',
                  maxHeight: isExpanded ? `${sortedTxns.length * 36 + 12 + (onAskAbout ? 40 : 0)}px` : '0px',
                  opacity: isExpanded ? 1 : 0,
                  transition: 'max-height 0.3s ease, opacity 0.25s ease',
                }}
              >
                <div
                  style={{
                    marginLeft: '36px',
                    paddingTop: '4px',
                    paddingBottom: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {sortedTxns.map((txn, tIdx) => (
                    <div
                      key={`txn-${index}-${tIdx}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '13px',
                        padding: '6px 8px',
                        borderRadius: '6px',
                        transition: 'background-color 0.15s ease',
                      }}
                      className="text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/30"
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            backgroundColor: COLORS[index % COLORS.length],
                            opacity: 0.6,
                            flexShrink: 0,
                          }}
                        />
                        {txn.name}
                      </span>
                      <span
                        style={{ fontWeight: '500', fontVariantNumeric: 'tabular-nums' }}
                        className="text-slate-700 dark:text-slate-300"
                      >
                        ${txn.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                  {onAskAbout && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAskAbout(item.name);
                      }}
                      style={{
                        marginTop: '6px',
                        padding: '5px 12px',
                        fontSize: '12px',
                        fontWeight: '500',
                        borderRadius: '6px',
                        border: 'none',
                        backgroundColor: 'rgba(37, 99, 235, 0.08)',
                        color: '#2563eb',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        alignSelf: 'flex-start',
                      }}
                      className="hover:bg-blue-100 dark:hover:bg-blue-900/30"
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'rgba(37, 99, 235, 0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'rgba(37, 99, 235, 0.08)';
                      }}
                    >
                      💬 Ask AI about {item.name}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CategoryPieChart;
