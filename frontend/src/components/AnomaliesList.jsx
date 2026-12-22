import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';
import { MerchantAvatar } from './BrandMark';

export default function AnomaliesList({ anomalies, onReviewed, triggerToast }) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const counts = {
    all: anomalies.length,
    pending: anomalies.filter((a) => (a.anomaly_status || 'pending') === 'pending').length,
    confirmed: anomalies.filter((a) => a.anomaly_status === 'confirmed').length,
    dismissed: anomalies.filter((a) => a.anomaly_status === 'dismissed').length,
  };

  const filtered =
    filterStatus === 'all'
      ? anomalies
      : anomalies.filter((a) => (a.anomaly_status || 'pending') === filterStatus);

  const handleReview = async (tx, status) => {
    setBusyId(tx.id);
    try {
      await api.patch(`/api/anomalies/${tx.id}/review`, { status });
      triggerToast(`Marked as ${status}.`);
      onReviewed?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to update review status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Review queue</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            {counts.pending} pending out of {counts.all} unusual charges detected by Isolation Forest
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 self-start">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
            { id: 'dismissed', label: `Dismissed (${counts.dismissed})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterStatus(t.id)}
              className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition ${
                filterStatus === t.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="surface-card divide-y divide-zinc-100 dark:divide-zinc-800/80">
        {filtered.length === 0 ? (
          <p className="p-12 text-center text-[13px] text-zinc-400">Nothing to review here.</p>
        ) : (
          filtered.map((tx) => {
            const status = tx.anomaly_status || 'pending';
            const busy = busyId === tx.id;
            const severity =
              tx.anomaly_score >= 0.75
                ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : tx.anomaly_score >= 0.45
                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300';

            return (
              <div key={tx.id} className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <MerchantAvatar name={tx.merchant} size="md" />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-medium text-zinc-900 dark:text-white">{tx.merchant}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${severity}`}>
                        score {tx.anomaly_score.toFixed(2)}
                      </span>
                      <span className="text-[11px] text-zinc-400">{tx.category}</span>
                      <span className="text-[11px] font-mono text-zinc-400">{tx.date}</span>
                    </div>
                    <p className="text-[12px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {tx.anomaly_reason || 'Unusual combination of amount, category, and daily volume.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 lg:shrink-0 pl-11 lg:pl-0">
                  <span className="text-[14px] font-mono font-semibold tabular text-zinc-900 dark:text-white mr-2">
                    {formatCurrency(tx.amount)}
                  </span>

                  {status !== 'confirmed' && (
                    <button
                      disabled={busy}
                      onClick={() => handleReview(tx, 'confirmed')}
                      className="px-2.5 py-1.5 rounded-lg text-[12px] font-medium bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200/70 dark:border-rose-500/30 transition"
                    >
                      {busy ? <Loader2 size={12} className="animate-spin inline" /> : 'Flag'}
                    </button>
                  )}
                  {status !== 'dismissed' && (
                    <button
                      disabled={busy}
                      onClick={() => handleReview(tx, 'dismissed')}
                      className="btn-secondary py-1.5 px-2.5 text-[12px]"
                    >
                      {busy ? <Loader2 size={12} className="animate-spin inline" /> : 'Dismiss'}
                    </button>
                  )}
                  {status !== 'pending' && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium capitalize px-2 py-1 rounded-md ${
                        status === 'confirmed'
                          ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10'
                          : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10'
                      }`}
                    >
                      <Check size={11} />
                      {status}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
