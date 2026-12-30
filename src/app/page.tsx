'use client';

import { useState, useCallback } from 'react';
import { AnalysisResult, MultiFileAnalysisResult } from '@/types';
import UploadScreen from '@/components/UploadScreen';
import Dashboard from '@/components/Dashboard';
import TrendDashboard from '@/components/TrendDashboard';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MOCK_CATEGORY_SPENDING, MOCK_MONTHLY_SPENDING, MOCK_TRANSACTION_COUNT, MOCK_TOTAL_SPENDING } from '@/utils/mockData';

export default function Home() {
  // Single-file result (legacy path)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  // Multi-file result (new path)
  const [multiResult, setMultiResult] = useState<MultiFileAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = useCallback(async (files: File[]) => {
    if (!files || files.length === 0) return;

    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);
    setMultiResult(null);

    try {
      const BACKEND = '/api/analyze-multi';

      console.log(`Uploading ${files.length} file(s) to ${BACKEND}`);

      const form = new FormData();
      for (const file of files) {
        form.append('files', file);
      }

      const resp = await fetch(BACKEND, {
        method: 'POST',
        body: form,
      });

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`Server error: ${resp.status} ${txt}`);
      }

      const json = await resp.json();

      // Multi-file response shape
      if (json.perFile) {
        const multiFileResult: MultiFileAnalysisResult = {
          perFile: json.perFile,
          combinedCategorySpending: json.combinedCategorySpending || [],
          combinedCategorizedTransactions: json.combinedCategorizedTransactions || {},
          categoryTrends: json.categoryTrends || [],
          combinedMonthlySpending: json.combinedMonthlySpending || [],
          trendSummary: json.trendSummary || {
            summary: '',
            insights: [],
            recommendations: [],
          },
          totalSpending: json.totalSpending || 0,
          transactionCount: json.transactionCount || 0,
          periodLabels: json.periodLabels || [],
        };
        setMultiResult(multiFileResult);
        console.log('Multi-file analysis complete:', multiFileResult.perFile.length, 'periods');
      } else {
        // Fallback: single-file legacy response (shouldn't happen with multi endpoint)
        const getTopCategory = (categorySpending: any[]) => {
          if (!Array.isArray(categorySpending) || categorySpending.length === 0) return null;
          return categorySpending.reduce((max, cat) => (cat.value > max.value) ? cat : max);
        };

        const parsed = json.parsed || {};
        const categorySpending = parsed.categorySpending || json.categorySpending || MOCK_CATEGORY_SPENDING;
        const monthlySpending = json.monthlySpending || MOCK_MONTHLY_SPENDING;

        setAnalysisResult({
          categorySpending,
          categorizedTransactions: parsed.categorizedTransactions || json.categorizedTransactions || {},
          monthlySpending,
          dailySpending: json.dailySpending || [],
          weeklySpending: json.weeklySpending || [],
          topCategory: getTopCategory(categorySpending),
          aiSummary: {
            summary: parsed.summary || json.summary || 'No summary available.',
            insights: parsed.insights || json.insights || [],
            recommendations: parsed.recommendations || json.recommendations || [],
          },
          totalSpending: json.totalSpending || MOCK_TOTAL_SPENDING,
          transactionCount: json.transactionCount || MOCK_TRANSACTION_COUNT,
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(`Error: ${errorMessage}`);
      console.error('File analysis error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  const handleReset = useCallback(() => {
    setAnalysisResult(null);
    setMultiResult(null);
    setError(null);
  }, []);

  const hasResult = Boolean(multiResult || analysisResult);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-bg">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-2.5">
            <span className="flex items-end gap-[3px] h-7 w-7 p-1.5 rounded-lg bg-accent" aria-hidden="true">
              <span className="w-1 h-[40%] rounded-sm bg-accent-contrast" />
              <span className="w-1 h-[70%] rounded-sm bg-accent-contrast" />
              <span className="w-1 h-full rounded-sm bg-accent-contrast" />
            </span>
            <span className="text-lg font-bold tracking-tight text-ink">
              Finalyze <span className="text-accent">AI</span>
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto flex-grow px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {!hasResult && !isLoading && (
          <div className="text-center mb-10 animate-fade-in">
            <p className="inline-block mb-5 px-3 py-1 rounded-full bg-accent-soft text-accent text-xs font-semibold tracking-wide uppercase">
              AI-powered spending insights
            </p>
            <h1 className="font-display text-5xl sm:text-7xl leading-[1.05] text-ink">
              See where your <em className="text-accent">money</em> goes.
            </h1>
            <p className="text-muted mt-5 text-lg max-w-xl mx-auto">
              Upload your bank statements to get AI-powered insights.
            </p>
          </div>
        )}
        {multiResult ? (
          <TrendDashboard result={multiResult} onReset={handleReset} />
        ) : analysisResult ? (
          <Dashboard result={analysisResult} onReset={handleReset} />
        ) : (
          <UploadScreen onFileUpload={handleFileUpload} isLoading={isLoading} error={error} />
        )}
      </main>

      <footer className="w-full max-w-7xl mx-auto px-4 py-6 text-center text-faint text-sm">
        <p>&copy; {new Date().getFullYear()} Finalyze-AI. All rights reserved.</p>
      </footer>
    </div>
  );
}
