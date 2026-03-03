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

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      backgroundColor: 'var(--upload-bg)',
      borderRadius: '20px',
      padding: '40px 32px',
      border: '1px solid var(--upload-border)',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
    }}
    className="dark:bg-slate-900 dark:border-slate-700">
      {isLoading ? (
        <AnalysisProgress isLoading={isLoading} />
      ) : (
        <>
          <h2 style={{ fontSize: '36px', fontWeight: '700', marginBottom: '16px', letterSpacing: '-0.5px' }} className="text-slate-900 dark:text-white">Upload Your Statements</h2>
          <p style={{ marginBottom: '32px', maxWidth: '500px', textAlign: 'center', fontSize: '16px', lineHeight: '1.6' }} className="text-slate-600 dark:text-slate-400">
            Drop one or more CSV/Excel files to begin. Upload multiple months for trend analysis.
          </p>

          <div 
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            style={{
              width: '100%',
              maxWidth: '500px',
              padding: '40px 32px',
              border: '2px dashed',
              borderColor: isDragging ? '#2563eb' : 'var(--upload-border-dashed)',
              borderRadius: '16px',
              textAlign: 'center',
              transition: 'all 0.3s ease',
              backgroundColor: isDragging ? '#eff6ff' : 'var(--upload-drop-bg)',
              cursor: 'pointer',
              transform: isDragging ? 'scale(1.02)' : 'scale(1)'
            }}
            className="dark:bg-slate-800 dark:border-slate-600 dark:hover:border-slate-500"
          >
            <input
              type="file"
              id="file-upload"
              style={{ display: 'none' }}
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              multiple
              onChange={handleFileChange}
            />
            <label htmlFor="file-upload" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <UploadIcon style={{ width: '48px', height: '48px', color: '#2563eb', marginBottom: '16px' }} />
              {selectedFiles.length > 0 ? (
                <span style={{ fontWeight: '500', fontSize: '16px' }} className="text-slate-900 dark:text-white">
                  {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} selected
                </span>
              ) : (
                <>
                  <span style={{ fontWeight: '600', color: '#2563eb', fontSize: '16px' }}>Click to upload</span>
                  <span style={{ fontSize: '14px' }} className="text-slate-500 dark:text-slate-400"> or drag and drop</span>
                </>
              )}
              <p style={{ fontSize: '12px', marginTop: '12px', margin: '12px 0 0 0' }} className="text-slate-500 dark:text-slate-400">CSV or XLSX · Multiple files supported (MAX. 10MB each)</p>
            </label>
          </div>

          {/* File list */}
          {selectedFiles.length > 0 && (
            <div style={{ marginTop: '20px', width: '100%', maxWidth: '500px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--card-bg, #f8fafc)',
                    border: '1px solid var(--card-border, #e2e8f0)',
                    fontSize: '14px',
                  }}
                  className="dark:bg-slate-800 dark:border-slate-700"
                >
                  <span className="text-slate-700 dark:text-slate-300" style={{ fontWeight: '500', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '360px' }}>
                    {file.name}
                  </span>
                  <button
                    onClick={(e) => { e.preventDefault(); removeFile(index); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '18px',
                      lineHeight: '1',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      color: '#94a3b8',
                      transition: 'color 0.2s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; }}
                    title="Remove file"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedFiles.length > 0 && (
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              style={{
                marginTop: '32px',
                paddingLeft: '32px',
                paddingRight: '32px',
                paddingTop: '12px',
                paddingBottom: '12px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontWeight: '600',
                borderRadius: '10px',
                border: 'none',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.15)',
                cursor: 'pointer',
                fontSize: '16px',
                transition: 'all 0.2s ease',
                opacity: isLoading ? 0.5 : 1
              }}
              onMouseEnter={(e) => {
                if (!isLoading) {
                  e.currentTarget.style.backgroundColor = '#1d4ed8';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(37, 99, 235, 0.25)';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isLoading) {
                  e.currentTarget.style.backgroundColor = '#2563eb';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(37, 99, 235, 0.15)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }
              }}
            >
              Analyze Now
            </button>
          )}

          {error && <p style={{ marginTop: '16px', fontSize: '14px' }} className="text-red-500 dark:text-red-400">{error}</p>}
        </>
      )}
    </div>
  );
};

export default UploadScreen;
