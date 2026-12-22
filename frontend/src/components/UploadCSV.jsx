import React, { useState } from 'react';
import { Upload, FileSpreadsheet, Download, Loader2, CheckCircle2, X } from 'lucide-react';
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
      triggerToast(res.data.message || 'Statement imported.');
      clearFile();
      onUploadSuccess?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Import failed.'), 'error');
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
      ['2026-07-04', 'TXN-DEMO-9005', 'Trader Joes', 'Groceries', '-112.40', '-2307.40', 'Weekly groceries'],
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
    <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Import CSV</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Upload a bank statement to sync new entries and detect duplicates
          </p>
        </div>
        <button onClick={downloadTemplate} className="btn-secondary self-start">
          <Download size={14} />
          Sample CSV
        </button>
      </div>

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
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleSelect(e.dataTransfer.files?.[0]);
          }}
          className={`border border-dashed rounded-xl p-10 text-center transition ${
            dragActive
              ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-50 dark:bg-zinc-900'
              : file
                ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-500/5'
                : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600'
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
            <div className="flex flex-col items-center gap-2.5">
              <FileSpreadsheet size={24} className="text-emerald-600 dark:text-emerald-400" />
              <p className="text-[13px] font-medium text-zinc-900 dark:text-white">{file.name}</p>
              <p className="text-[11px] font-mono text-zinc-400">{(file.size / 1024).toFixed(1)} KB</p>
              <button onClick={clearFile} className="btn-secondary text-[12px] py-1 px-2.5 mt-1">
                <X size={12} /> Remove
              </button>
            </div>
          ) : (
            <label htmlFor="csv-upload-input" className="cursor-pointer flex flex-col items-center gap-2.5">
              <Upload size={22} className="text-zinc-400" />
              <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
                <span className="font-medium text-zinc-900 dark:text-white underline underline-offset-4">
                  Choose a file
                </span>{' '}
                or drag it here
              </p>
              <p className="text-[11px] text-zinc-400 font-mono">
                {REQUIRED_HEADERS.join(', ')} · max 5 MB
              </p>
            </label>
          )}
        </div>

        {missingHeaders.length > 0 && (
          <div className="p-3 rounded-lg text-[12px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300">
            Missing columns: <strong>{missingHeaders.join(', ')}</strong>
          </div>
        )}

        {previewRows.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Preview</p>
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left text-[11px] font-mono">
                <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    {previewHeaders.map((h, i) => (
                      <th key={i} className="px-3 py-2 font-medium text-zinc-500 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {previewRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-1.5 text-zinc-700 dark:text-zinc-300 whitespace-nowrap">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {file && (
          <button onClick={handleUpload} disabled={uploading || missingHeaders.length > 0} className="btn-primary w-full py-2.5">
            {uploading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Importing...
              </>
            ) : (
              'Import statement'
            )}
          </button>
        )}

        {result && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5 text-[12px] text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-medium">{result.message}</p>
              <p className="opacity-75 mt-0.5">{result.anomalies_flagged ?? 0} total items flagged after refresh.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
