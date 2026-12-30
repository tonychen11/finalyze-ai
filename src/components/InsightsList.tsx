import React, { useState } from 'react';
import { LightbulbIcon } from './icons/LightbulbIcon';
import { AlertIcon } from './icons/AlertIcon';

interface InsightsListProps {
  title: string;
  items: string[];
  type: 'insight' | 'recommendation';
  onAskAbout?: (text: string) => void;
}

const InsightsList: React.FC<InsightsListProps> = ({ title, items, type, onAskAbout }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    
    const icon = type === 'insight' 
        ? <LightbulbIcon style={{ width: '20px', height: '20px', color: '#d9902b' }} /> 
        : <AlertIcon style={{ width: '20px', height: '20px', color: 'var(--accent)' }} />;
    
    const borderColor = type === 'insight' ? 'rgba(232, 163, 61, 0.25)' : 'var(--accent-soft)';
    const bgColor = type === 'insight' ? 'rgba(232, 163, 61, 0.12)' : 'var(--accent-soft)';

    return (
        <div 
            onClick={() => setIsExpanded(!isExpanded)}
            style={{
              padding: '28px',
              borderRadius: '16px',
              boxShadow: 'var(--shadow)',
              border: '1px solid var(--card-border)',
              backgroundColor: 'var(--card-bg)',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              height: isExpanded ? 'auto' : '80px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: isExpanded ? 'flex-start' : 'center',
              overflow: isExpanded ? 'auto' : 'hidden'
            }}
           
            onMouseEnter={(e) => {
              if (!isExpanded) {
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.10)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isExpanded) {
                e.currentTarget.style.boxShadow = 'var(--shadow)';
              }
            }}
        >
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: isExpanded ? '20px' : '0' }}>
                <div style={{
                  flexShrink: 0,
                  padding: '8px',
                  borderRadius: '8px',
                  backgroundColor: bgColor,
                  border: `1px solid ${borderColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                   {icon}
                </div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', margin: 0 }} className="text-ink">{title}</h3>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 'auto', transition: 'transform 0.3s ease', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }} className="text-faint"><polyline points="6 9 12 15 18 9" /></svg>
            </div>
            
            {isExpanded && (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {items.map((item, index) => (
                        <li key={index} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                            <div style={{
                              flexShrink: 0,
                              marginTop: '2px',
                              padding: '8px',
                              borderRadius: '8px',
                              backgroundColor: bgColor,
                              border: `1px solid ${borderColor}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                               {icon}
                            </div>
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <span style={{ fontSize: '15px', lineHeight: '1.6' }} className="text-body">{item}</span>
                              {onAskAbout && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAskAbout(item);
                                  }}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: '12px',
                                    fontWeight: '500',
                                    borderRadius: '6px',
                                    border: 'none',
                                    backgroundColor: 'color-mix(in srgb, var(--accent) 8%, transparent)',
                                    color: 'var(--accent)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    alignSelf: 'flex-start',
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = 'color-mix(in srgb, var(--accent) 15%, transparent)';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = 'color-mix(in srgb, var(--accent) 8%, transparent)';
                                  }}
                                >
                                  Ask AI
                                </button>
                              )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default InsightsList;
