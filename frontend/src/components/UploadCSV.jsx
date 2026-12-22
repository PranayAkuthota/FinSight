import React, { useState } from 'react';
import { UploadCloud, FileSpreadsheet, Download, Loader2, CheckCircle2, X } from 'lucide-react';
import { api, getApiError } from '../api/client';

const REQUIRED_HEADERS = ['date', 'transaction_id', 'merchant', 'category', 'amount', 'balance'];

export default function UploadCSV({ onUploadSuccess, triggerToast }) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [previewHeaders, setPreviewHeaders] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);

  const inspectCsv = (selected) => {
    setFile(selected);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 6);
      if (lines.length === 0) return;
      const parseLine = (line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));
      setPreviewHeaders(parseLine(lines[0]));
      setPreviewRows(lines.slice(1).map(parseLine));
    };
    reader.readAsText(selected.slice(0, 64_000));
  };

  const handleSelect = (selected) => {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith('.csv')) {
      triggerToast('Only .csv files are supported.', 'error');
      return;
    }
    inspectCsv(selected);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleSelect(e.dataTransfer.files?.[0]);
  };

  const clearFile = () => {
    setFile(null);
    setPreviewHeaders([]);
    setPreviewRows([]);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/api/upload', formData);
      setResult(res.data);
      triggerToast(res.data.message || 'CSV imported successfully!');
      clearFile();
      onUploadSuccess?.();
    } catch (err) {
      triggerToast(getApiError(err, 'CSV upload failed.'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const downloadTemplate = () => {
    const csv = [
      ['date', 'transaction_id', 'merchant', 'category', 'amount', 'balance', 'description'],
      ['2026-07-01', 'TXN-DEMO-9001', 'Tesla Charging', 'Travel', '-45.00', '4955.00', 'Supercharger refill'],
      ['2026-07-02', 'TXN-DEMO-9002', 'AWS Cloud', 'Utilities', '-350.00', '4605.00', 'Monthly server billing'],
      ['2026-07-03', 'TXN-DEMO-9003', 'FinSight Corp', 'Salary', '5200.00', '9805.00', 'Payroll deposit'],
      ['2026-07-04', 'TXN-DEMO-9004', 'Rolex Boutique', 'Shopping', '-12000.00', '-2195.00', 'High-value watch outlier'],
      ['2026-07-04', 'TXN-DEMO-9005', 'Trader Joe’s', 'Groceries', '-112.40', '-2307.40', 'Weekly groceries'],
    ]
      .map((r) => r.join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finsight_sample_ledger.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const normalizedHeaders = previewHeaders.map((h) => h.toLowerCase().replace(/[\s-]/g, '_'));
  const missingHeaders = previewHeaders.length
    ? REQUIRED_HEADERS.filter((req) => !normalizedHeaders.includes(req))
    : [];

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">
            Import CSV Statement
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Preview rows, validate schema, deduplicate IDs, and retrain ML + FAISS automatically.
          </p>
        </div>
        <button onClick={downloadTemplate} className="btn-secondary self-start">
          <Download size={15} />
          Sample CSV
        </button>
      </div>

      {/* Dropzone */}
      <div className="surface-card p-6 space-y-5">
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl p-10 text-center transition ${
            dragActive
              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10'
              : file
                ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-500/5'
                : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400'
          }`}
        >
          <input
            id="csv-upload-input"
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => handleSelect(e.target.files?.[0])}
          />

          {file ? (
            <div className="flex flex-col items-center gap-3">
              <div className="p-3.5 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <FileSpreadsheet size={28} />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{file.name}</p>
                <p className="text-xs text-slate-400 font-mono">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <button onClick={clearFile} className="btn-secondary text-xs py-1.5 px-3">
                <X size={13} />
                Remove file
              </button>
            </div>
          ) : (
            <label htmlFor="csv-upload-input" className="cursor-pointer flex flex-col items-center gap-3">
              <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <UploadCloud size={28} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
                    Click to browse
                  </span>{' '}
                  or drag & drop a bank statement CSV
                </p>
                <p className="text-xs text-slate-400">
                  Required columns: {REQUIRED_HEADERS.join(', ')} (max 5 MB, UTF-8)
                </p>
              </div>
            </label>
          )}
        </div>

        {/* Missing headers warning */}
        {missingHeaders.length > 0 && (
          <div className="p-3 rounded-xl text-xs font-medium bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
            Missing required column(s): <strong>{missingHeaders.join(', ')}</strong>
          </div>
        )}

        {/* Live preview */}
        {previewRows.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Preview (First {previewRows.length} rows)
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {previewHeaders.map((h, i) => (
                      <th key={i} className="px-3 py-2 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {previewRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap font-mono">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {file && (
          <button
            onClick={handleUpload}
            disabled={uploading || missingHeaders.length > 0}
            className="btn-primary w-full py-3"
          >
            {uploading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Importing & Retraining ML Model...
              </>
            ) : (
              'Import Statement & Run Detection'
            )}
          </button>
        )}

        {result && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 size={18} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-semibold">{result.message}</p>
              <p className="text-xs opacity-80 mt-0.5">
                {result.anomalies_flagged ?? 0} total anomalies flagged after retraining. FAISS vector index is updating in the background.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
