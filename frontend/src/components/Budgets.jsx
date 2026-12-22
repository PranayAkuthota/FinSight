import React, { useState } from 'react';
import { Wallet, Plus, Trash2, AlertTriangle, CheckCircle2, Pencil, Check, X, Loader2 } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';

export default function Budgets({ summary, selectedMonth, onMonthChange, onChanged, triggerToast }) {
  const [newCategory, setNewCategory] = useState('');
  const [newLimit, setNewLimit] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  const items = summary?.items || [];
  const availableMonths = summary?.available_months || [];
  const suggested = summary?.suggested_categories || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    const limitNum = Number(newLimit);
    if (!newCategory.trim() || !Number.isFinite(limitNum) || limitNum <= 0) {
      triggerToast('Choose a category and positive monthly limit.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/budgets', { category: newCategory.trim(), monthly_limit: limitNum });
      setNewCategory('');
      setNewLimit('');
      triggerToast('Budget saved.');
      onChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to save budget.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (budgetId) => {
    const val = Number(editValue);
    if (!Number.isFinite(val) || val <= 0) {
      triggerToast('Enter a valid positive limit.', 'error');
      return;
    }
    try {
      await api.put(`/api/budgets/${budgetId}`, { monthly_limit: val });
      setEditingId(null);
      triggerToast('Budget updated.');
      onChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to update budget.'), 'error');
    }
  };

  const handleDelete = async (budget) => {
    try {
      await api.delete(`/api/budgets/${budget.id}`);
      triggerToast(`Removed ${budget.category} budget.`);
      onChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to remove budget.'), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">
            Monthly Budgets
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track category spending limits against actual outflows in real time.
          </p>
        </div>

        {availableMonths.length > 0 && (
          <select
            value={selectedMonth || summary?.month || ''}
            onChange={(e) => onMonthChange(e.target.value)}
            className="input-field w-44 font-mono"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Budgeted</p>
          <p className="text-2xl font-display font-bold tabular text-slate-900 dark:text-white mt-1">
            {formatCurrency(summary?.total_budgeted || 0)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Spent ({summary?.month || '—'})</p>
          <p className="text-2xl font-display font-bold tabular text-slate-900 dark:text-white mt-1">
            {formatCurrency(summary?.total_spent || 0)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Overall Utilization</p>
          <p
            className={`text-2xl font-display font-bold tabular mt-1 ${
              (summary?.overall_utilization_pct || 0) > 100
                ? 'text-rose-600 dark:text-rose-400'
                : (summary?.overall_utilization_pct || 0) >= 80
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {(summary?.overall_utilization_pct || 0).toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Add Budget Form */}
      <form onSubmit={handleAdd} className="surface-card p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
        <div className="flex-1 space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Category</label>
          <input
            list="budget-category-suggestions"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="e.g. Groceries, Dining, Travel"
            className="input-field"
          />
          <datalist id="budget-category-suggestions">
            {suggested.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>
        <div className="sm:w-48 space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Monthly Limit ($)</label>
          <input
            type="number"
            min="1"
            step="1"
            value={newLimit}
            onChange={(e) => setNewLimit(e.target.value)}
            placeholder="500"
            className="input-field font-mono"
          />
        </div>
        <button type="submit" disabled={saving} className="btn-primary py-2.5">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} />}
          Save Budget
        </button>
      </form>

      {/* Budget Cards Grid */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((b) => {
            const isOver = b.status === 'exceeded';
            const isWarn = b.status === 'warning';
            const barClass = isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-500';
            const badgeClass = isOver
              ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
              : isWarn
                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';

            return (
              <div key={b.id} className="surface-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      <Wallet size={17} />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {b.category}
                      </h3>
                      <span className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeClass}`}>
                        {isOver ? <AlertTriangle size={11} /> : <CheckCircle2 size={11} />}
                        {isOver ? 'Over Budget' : isWarn ? 'Near Limit' : 'On Track'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {editingId === b.id ? (
                      <>
                        <input
                          type="number"
                          min="1"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="input-field w-24 py-1 px-2 text-xs font-mono"
                        />
                        <button
                          onClick={() => handleUpdate(b.id)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                          title="Save"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Cancel"
                        >
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingId(b.id);
                            setEditValue(String(b.monthly_limit));
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                          title="Edit limit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(b)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Delete budget"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono tabular">
                    <span className="text-slate-500 dark:text-slate-400">
                      Spent <strong className="text-slate-900 dark:text-white">{formatCurrency(b.spent)}</strong> of{' '}
                      {formatCurrency(b.monthly_limit)}
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">{b.utilization_pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                      style={{ width: `${Math.min(100, b.utilization_pct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular">
                    {b.remaining >= 0
                      ? `${formatCurrency(b.remaining)} remaining`
                      : `${formatCurrency(Math.abs(b.remaining))} over limit`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="surface-card p-10 text-center text-sm text-slate-400">
          No budgets configured yet. Add your first category spending cap above.
        </div>
      )}
    </div>
  );
}

