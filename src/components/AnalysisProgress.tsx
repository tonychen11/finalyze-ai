'use client';

import React, { useState, useEffect, useRef } from 'react';

interface AnalysisProgressProps {
  isLoading: boolean;
}

const steps = [
  { label: 'Uploading files', description: 'Securely transferring your data' },
  { label: 'Analyzing with AI', description: 'Categorizing spending across periods' },
  { label: 'Synthesizing trends', description: 'Detecting patterns across your statements' },
];

const AnalysisProgress: React.FC<AnalysisProgressProps> = ({ isLoading }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const loadingStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isLoading) {
      setCurrentStep(0);
      setProgress(100);
      progressRef.current = 100;
      loadingStartRef.current = null;
      return;
    }

    // Initialize loading start time
    if (!loadingStartRef.current) {
      loadingStartRef.current = Date.now();
      progressRef.current = 0;
    }

    // Switch steps at timed intervals
    const stepTimeout1 = setTimeout(() => {
      setCurrentStep(1);
    }, 3000);
    const stepTimeout2 = setTimeout(() => {
      setCurrentStep(2);
    }, 8000);

    // Animate progress bar with easing curve
    // Progresses quickly at first, then slows down as it approaches 95%
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        // Never decrease progress, only increase
        const elapsed = Date.now() - (loadingStartRef.current || Date.now());
        
        // Easing function: starts fast, then slows down (quadratic ease-out)
        // This creates a smooth, natural-looking progress that doesn't reset
        const timeSeconds = elapsed / 1000;
        const easeProgress = Math.min(1 - Math.pow(1 - timeSeconds / 30, 2), 0.95);
        const newProgress = easeProgress * 100;
        
        // Only update if progress increases
        progressRef.current = Math.max(progressRef.current, newProgress);
        return progressRef.current;
      });
    }, 100);

    return () => {
      clearTimeout(stepTimeout1);
      clearTimeout(stepTimeout2);
      clearInterval(progressInterval);
    };
  }, [isLoading]);

  return (
    <div className="flex flex-col items-center justify-center text-center min-h-[50vh] px-6 py-12">
      {/* Steps indicator */}
      <ol className="flex justify-center gap-6 sm:gap-10 w-full max-w-xl mb-12">
        {steps.map((step, index) => {
          const isDone = index < currentStep;
          const isCurrent = index === currentStep;
          return (
            <li
              key={index}
              className={`flex flex-col items-center transition-opacity ${index <= currentStep ? 'opacity-100' : 'opacity-40'}`}
            >
              <span
                className={`flex items-center justify-center w-11 h-11 rounded-full font-semibold tabular transition-all ${
                  isDone || isCurrent ? 'bg-accent text-accent-contrast' : 'bg-track text-faint'
                } ${isCurrent ? 'ring-4 ring-[var(--accent-soft)]' : ''}`}
              >
                {isDone ? '✓' : index + 1}
              </span>
              <span className="text-xs text-muted mt-2 font-medium">{step.label}</span>
            </li>
          );
        })}
      </ol>

      {/* Current step */}
      <h2 className="font-display text-4xl text-ink mb-2">{steps[currentStep].label}...</h2>
      <p className="text-sm text-muted mb-8">{steps[currentStep].description}</p>

      {/* Progress bar */}
      <div className="w-full max-w-sm h-1.5 bg-track rounded-full overflow-hidden mb-6">
        <div
          className={`h-full bg-accent rounded-full ${progress >= 95 ? 'animate-pulse' : ''}`}
          style={{ width: `${progress}%`, transition: 'width 0.8s ease' }}
        />
      </div>

      <p className={`text-sm font-medium ${progress >= 95 ? 'text-accent' : 'text-muted'}`}>
        {progress >= 95 ? 'Almost there, finalizing your analysis...' : 'Processing your data...'}
      </p>
    </div>
  );
};

export default AnalysisProgress;
