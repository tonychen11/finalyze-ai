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

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center p-4 sm:p-6 lg:p-8 transition-colors">
      <header className="w-full max-w-7xl mx-auto mb-8 text-center flex flex-col items-center gap-4">
        <div className="flex justify-center w-full">
          <ThemeToggle />
        </div>
        <h1 className="text-5xl sm:text-6xl font-bold text-slate-900 dark:text-white">
          Finalyze <span className="text-blue-600 dark:text-blue-400">AI</span>
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2 text-xl">
          Upload your bank statements to get AI-powered insights.
        </p>
      </header>
      <main className="w-full max-w-7xl mx-auto flex-grow">
        {multiResult ? (
          <TrendDashboard result={multiResult} onReset={handleReset} />
        ) : analysisResult ? (
          <Dashboard result={analysisResult} onReset={handleReset} />
        ) : (
          <UploadScreen onFileUpload={handleFileUpload} isLoading={isLoading} error={error} />
        )}
      </main>
      <footer className="w-full max-w-7xl mx-auto mt-8 text-center text-slate-500 dark:text-slate-400 text-sm">
        <p>&copy; {new Date().getFullYear()} Finalyze-AI. All rights reserved.</p>
      </footer>
    </div>
  );
}
