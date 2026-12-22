import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';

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

  const getRiskStyle = (score) => {
    if (score >= 0.75) {
      return { label: 'Critical', cls: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300' };
    }
    if (score >= 0.45) {
      return { label: 'Elevated', cls: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300' };
    }
    return { label: 'Moderate', cls: 'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300' };
  };

  const handleReview = async (tx, status) => {
    setBusyId(tx.id);
    try {
      await api.patch(`/api/anomalies/${tx.id}/review`, { status });
      triggerToast(`Marked ${tx.merchant} as ${status}.`);
      onReviewed?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to update anomaly status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white flex items-center gap-3">
          <ShieldAlert className="text-rose-500" size={28} />
          Anomaly Review Queue
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Per-user Isolation Forest (contamination = 2%) with dynamic statistical explanations and human-in-the-loop review.
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pending Review', val: counts.pending, color: 'text-amber-600 dark:text-amber-400', icon: Clock },
          { label: 'Confirmed Alerts', val: counts.confirmed, color: 'text-rose-600 dark:text-rose-400', icon: ShieldAlert },
          { label: 'Dismissed (Safe)', val: counts.dismissed, color: 'text-emerald-600 dark:text-emerald-400', icon: CheckCircle2 },
          { label: 'Total Flagged', val: counts.all, color: 'text-slate-900 dark:text-white', icon: ShieldAlert },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{card.label}</p>
                <p className={`text-2xl font-display font-bold tabular mt-1 ${card.color}`}>{card.val}</p>
              </div>
              <Icon size={20} className="text-slate-300 dark:text-slate-600" />
            </div>
          );
        })}
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'pending', label: `Pending (${counts.pending})` },
          { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
          { id: 'dismissed', label: `Dismissed (${counts.dismissed})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setFilterStatus(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              filterStatus === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="surface-card p-12 text-center text-sm text-slate-400">
            No flagged transactions in this view.
          </div>
        ) : (
          filtered.map((tx) => {
            const risk = getRiskStyle(tx.anomaly_score);
            const status = tx.anomaly_status || 'pending';
            const busy = busyId === tx.id;
            return (
              <div key={tx.id} className="surface-card p-5 flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {tx.merchant}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {tx.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${risk.cls}`}>
                      {risk.label} · {tx.anomaly_score.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{tx.date}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tx.anomaly_reason ||
                      'Statistical outlier flagged across amount, daily volume, and merchant frequency.'}
                  </p>
                  {tx.description && (
                    <p className="text-[11px] text-slate-400 italic">Memo: {tx.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
                  <span className="text-lg font-mono font-bold tabular text-rose-600 dark:text-rose-400 mr-2">
                    {formatCurrency(tx.amount)}
                  </span>

                  {status !== 'confirmed' && (
                    <button
                      disabled={busy}
                      onClick={() => handleReview(tx, 'confirmed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/30 transition"
                    >
                      {busy ? <Loader2 size={13} className="animate-spin" /> : <ShieldAlert size={13} />}
                      Confirm
                    </button>
                  )}
                  {status !== 'dismissed' && (
                    <button
                      disabled={busy}
                      onClick={() => handleReview(tx, 'dismissed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/30 transition"
                    >
                      {busy ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />}
                      Dismiss
                    </button>
                  )}
                  {status !== 'pending' && (
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider ${
                        status === 'confirmed'
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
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
