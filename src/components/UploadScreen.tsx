'use client';

import React, { useState, useCallback } from 'react';
import { UploadIcon } from './icons/UploadIcon';
import AnalysisProgress from './AnalysisProgress';

interface UploadScreenProps {
  onFileUpload: (files: File[]) => void;
  isLoading: boolean;
  error: string | null;
}

const UploadScreen: React.FC<UploadScreenProps> = ({ onFileUpload, isLoading, error }) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const addFiles = (fileList: FileList) => {
    const newFiles = Array.from(fileList).filter(
      (f) => /\.(csv|xlsx?)$/i.test(f.name)
    );
    setSelectedFiles((prev) => {
      // Deduplicate by name+size
      const existing = new Set(prev.map((f) => `${f.name}|${f.size}`));
      const unique = newFiles.filter((f) => !existing.has(`${f.name}|${f.size}`));
      return [...prev, ...unique];
    });
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      addFiles(event.target.files);
    }
  };

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, []);

  const handleSubmit = () => {
    if (selectedFiles.length > 0 && !isLoading) {
      onFileUpload(selectedFiles);
    }
  };

  if (isLoading) {
    return (
      <div className="card max-w-2xl mx-auto">
        <AnalysisProgress isLoading={isLoading} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="card p-5 sm:p-8">
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed text-center transition-all ${
            isDragging ? 'border-accent bg-accent-soft scale-[1.01]' : 'border-line bg-surface-2 hover:border-accent'
          }`}
        >
          <input
            type="file"
            id="file-upload"
            className="hidden"
            accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
            multiple
            onChange={handleFileChange}
          />
          <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center px-6 py-12">
            <span className="flex items-center justify-center w-14 h-14 mb-4 rounded-full bg-accent-soft text-accent">
              <UploadIcon style={{ width: '26px', height: '26px' }} />
            </span>
            {selectedFiles.length > 0 ? (
              <span className="font-semibold text-ink">
                {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} selected
              </span>
            ) : (
              <span className="text-body">
                <span className="font-semibold text-accent">Click to upload</span> or drag and drop
              </span>
            )}
            <span className="text-xs mt-2 text-faint">CSV or XLSX, up to 10MB each. Add several months for trend analysis.</span>
          </label>
        </div>

        {/* File list */}
        {selectedFiles.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {selectedFiles.map((file, index) => (
              <li
                key={`${file.name}-${index}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-line bg-surface text-sm"
              >
                <span className="font-medium text-body truncate">{file.name}</span>
                <button
                  onClick={(e) => { e.preventDefault(); removeFile(index); }}
                  className="text-lg leading-none px-1.5 rounded text-faint hover:text-danger transition-colors"
                  title="Remove file"
                  aria-label={`Remove ${file.name}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        {selectedFiles.length > 0 && (
          <button
            onClick={handleSubmit}
            disabled={isLoading}
            className="mt-6 w-full py-3 rounded-xl bg-accent text-accent-contrast font-semibold hover:bg-accent-strong transition-colors disabled:opacity-50"
          >
            Analyze Now
          </button>
        )}

        {error && <p className="mt-4 text-sm text-danger break-words">{error}</p>}
      </div>

      <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-muted">
        <li className="flex items-center gap-2 justify-center"><span className="w-1.5 h-1.5 rounded-full bg-accent" />Spending by category</li>
        <li className="flex items-center gap-2 justify-center"><span className="w-1.5 h-1.5 rounded-full bg-accent" />Daily, weekly, monthly trends</li>
        <li className="flex items-center gap-2 justify-center"><span className="w-1.5 h-1.5 rounded-full bg-accent" />Ask follow-up questions</li>
      </ul>
    </div>
  );
};

export default UploadScreen;
