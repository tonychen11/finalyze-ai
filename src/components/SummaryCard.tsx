import React from 'react';
import { ChartIcon } from './icons/ChartIcon';

interface SummaryCardProps {
  summary: string;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ summary }) => {
  return (
    <div style={{
      backgroundColor: 'var(--surface)',
      padding: '28px',
      borderRadius: '16px',
      boxShadow: 'var(--shadow)',
      border: '1px solid var(--border)',
      height: '100%'
    }}>
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
        <div style={{
          flexShrink: 0,
          backgroundColor: 'var(--accent-soft)',
          padding: '12px',
          borderRadius: '10px'
        }}>
          <ChartIcon style={{ width: '24px', height: '24px', color: 'var(--accent)' }} />
        </div>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: 'var(--text)', margin: '0 0 12px 0' }}>AI Summary</h3>
          <p style={{ fontSize: '14px', color: 'var(--muted)', lineHeight: '1.6', margin: 0 }}>{summary}</p>
        </div>
      </div>
    </div>
  );
};

export default SummaryCard;
