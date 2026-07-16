import React, { useState } from 'react';
import { UploadCloud, FileSpreadsheet, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import axios from 'axios';

export default function UploadCSV({ onUploadSuccess, triggerToast }) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      if (selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
      } else {
        triggerToast("Only CSV files are supported.", "error");
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
      } else {
        triggerToast("Only CSV files are supported.", "error");
      }
    }
  };

  const uploadFile = async () => {
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post("/api/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      triggerToast(res.data.message || "File uploaded successfully!", "success");
      setFile(null);
      if (onUploadSuccess) onUploadSuccess();
    } catch (err) {
      const errMsg = err.response?.data?.detail || "Failed to upload CSV file.";
      triggerToast(errMsg, "error");
    } finally {
      setUploading(false);
    }
  };

  // Dynamically generate and download a sample CSV template for testing
  const downloadTemplate = () => {
    const csvContent = [
      ["date", "transaction_id", "merchant", "category", "amount", "balance", "description"],
      ["2026-07-01", "TXN-MAN-9001", "Tesla Charging", "Travel", "-45.00", "4955.00", "Supercharger refill"],
      ["2026-07-02", "TXN-MAN-9002", "Amazon Web Services", "Utilities", "-350.00", "4605.00", "Monthly cloud server billing"],
      ["2026-07-03", "TXN-MAN-9003", "FinSight Corp Payout", "Salary", "5000.00", "9605.00", "Bonus payout"],
      ["2026-07-04", "TXN-MAN-9004", "Rolex Boutique", "Shopping", "-12000.00", "-2395.00", "Suspicious expensive luxury watch purchase"],
      ["2026-07-04", "TXN-MAN-9005", "Walmart Supercenter", "Groceries", "-120.50", "-2515.50", "Weekly grocery run"]
    ].map(e => e.join(",")).join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "finsight_sample_ledger.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-white">Upload Financial CSV</h2>
        <p className="text-gray-400 mt-1">Ingest new bank statements. The anomaly detection model and vector indexing pipeline will retrain instantly.</p>
      </div>

      <div className="glass-card p-8 rounded-2xl space-y-6">
        {/* Drag and Drop Zone */}
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center transition-all ${
            dragActive 
              ? 'border-blue-500 bg-blue-500/5' 
              : file 
                ? 'border-emerald-500/50 bg-emerald-500/5' 
                : 'border-darkBorder bg-darkBg/30 hover:border-gray-700'
          }`}
        >
          <input
            type="file"
            id="csv-file-input"
            className="hidden"
            accept=".csv"
            onChange={handleFileChange}
          />
          
          {file ? (
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="bg-emerald-500/10 p-4 rounded-full border border-emerald-500/25 text-emerald-400">
                <FileSpreadsheet size={32} />
              </div>
              <div>
                <p className="font-semibold text-white">{file.name}</p>
                <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(2)} KB</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setFile(null)}
                  disabled={uploading}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-800 text-gray-400 hover:text-white border border-darkBorder transition"
                >
                  Clear File
                </button>
                <label
                  htmlFor="csv-file-input"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-800 text-gray-300 hover:text-white border border-darkBorder cursor-pointer transition"
                >
                  Change File
                </label>
              </div>
            </div>
          ) : (
            <label htmlFor="csv-file-input" className="flex flex-col items-center cursor-pointer text-center space-y-4">
              <div className="bg-blue-500/10 p-4 rounded-full border border-blue-500/25 text-blue-400">
                <UploadCloud size={32} />
              </div>
              <div>
                <span className="text-sm font-semibold text-blue-400 hover:underline">Click to upload</span>
                <span className="text-sm text-gray-400"> or drag and drop statement CSV</span>
                <p className="text-xs text-gray-500 mt-1">Make sure column headers are: date, transaction_id, merchant, category, amount, balance</p>
              </div>
            </label>
          )}
        </div>

        {/* Action Button */}
        {file && (
          <button
            onClick={uploadFile}
            disabled={uploading}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold bg-blue-600 hover:bg-blue-500 text-white transition disabled:opacity-50"
          >
            {uploading ? (
              <>
                <RefreshCw size={18} className="animate-spin" />
                <span>Processing Models & Ingestion...</span>
              </>
            ) : (
              <span>Process Statement Ingestion</span>
            )}
          </button>
        )}
      </div>

      {/* CSV Spec Helper */}
      <div className="glass-card p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-semibold text-white flex items-center gap-2">
            <CheckCircle2 size={16} className="text-blue-400" />
            <span>Need a sample template for testing?</span>
          </h4>
          <p className="text-xs text-gray-400">Download a pre-formatted ledger CSV with synthetic anomalies to test pipeline accuracy immediately.</p>
        </div>
        <button
          onClick={downloadTemplate}
          className="px-4 py-2.5 text-xs font-bold rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600/20 transition-all shrink-0"
        >
          Download Sample CSV
        </button>
      </div>
    </div>
  );
}
