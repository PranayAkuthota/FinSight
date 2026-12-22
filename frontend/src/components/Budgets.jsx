import React, { useState } from 'react';
import { Plus, Trash2, Pencil, Check, X, Loader2 } from 'lucide-react';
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
      triggerToast('Choose a category and positive limit.', 'error');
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
      triggerToast('Limit updated.');
      onChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to update budget.'), 'error');
    }
  };

  const handleDelete = async (budget) => {
    try {
      await api.delete(`/api/budgets/${budget.id}`);
      triggerToast(`Removed ${budget.category}.`);
      onChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to remove budget.'), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Budgets</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Monthly category limits for {summary?.month || 'this month'}
          </p>
        </div>

        {availableMonths.length > 0 && (
          <select
            value={selectedMonth || summary?.month || ''}
            onChange={(e) => onMonthChange(e.target.value)}
            className="input-field w-36 font-mono text-[12px]"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        )}
      </div>

      {/* Unified Summary Strip */}
      <div className="surface-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-zinc-800">
        <div className="p-5">
          <p className="text-[12px] text-zinc-500 font-medium">Total budgeted</p>
          <p className="text-[22px] font-semibold font-mono tabular text-zinc-900 dark:text-white mt-1">
            {formatCurrency(summary?.total_budgeted || 0, { decimals: 0 })}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[12px] text-zinc-500 font-medium">Spent</p>
          <p className="text-[22px] font-semibold font-mono tabular text-zinc-900 dark:text-white mt-1">
            {formatCurrency(summary?.total_spent || 0, { decimals: 0 })}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[12px] text-zinc-500 font-medium">Utilization</p>
          <p
            className={`text-[22px] font-semibold font-mono tabular mt-1 ${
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

      {/* Add form */}
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
        <input
          list="budget-cat-list"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder="Category (e.g. Groceries, Travel)"
          className="input-field flex-1"
        />
        <datalist id="budget-cat-list">
          {suggested.map((cat) => <option key={cat} value={cat} />)}
        </datalist>
        <input
          type="number"
          min="1"
          step="1"
          value={newLimit}
          onChange={(e) => setNewLimit(e.target.value)}
          placeholder="Monthly limit ($)"
          className="input-field sm:w-44 font-mono"
        />
        <button type="submit" disabled={saving} className="btn-primary shrink-0">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Set limit
        </button>
      </form>

      {/* Budget List */}
      <div className="surface-card divide-y divide-zinc-100 dark:divide-zinc-800/80">
        {items.length === 0 ? (
          <p className="p-10 text-center text-[13px] text-zinc-400">No limits configured yet.</p>
        ) : (
          items.map((b) => {
            const isOver = b.status === 'exceeded';
            const isWarn = b.status === 'warning';
            const barClass = isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-zinc-900 dark:bg-zinc-200';
            const statusText = isOver
              ? 'text-rose-600 dark:text-rose-400'
              : isWarn
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-zinc-500';

            return (
              <div key={b.id} className="p-4 sm:px-5 space-y-2.5 group">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[14px] font-medium text-zinc-900 dark:text-white">{b.category}</span>
                    <span className={`text-[11px] font-medium ${statusText}`}>
                      {isOver ? 'Over limit' : isWarn ? 'Near limit' : 'On track'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {editingId === b.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="input-field w-24 py-1 px-2 text-[12px] font-mono"
                        />
                        <button onClick={() => handleUpdate(b.id)} className="p-1 rounded text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10">
                          <Check size={14} />
                        </button>
                        <button onClick={() => setEditingId(null)} className="p-1 rounded text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-[13px] font-mono tabular text-zinc-500 dark:text-zinc-400">
                          <strong className="text-zinc-900 dark:text-white font-medium">{formatCurrency(b.spent, { decimals: 0 })}</strong>{' '}
                          / {formatCurrency(b.monthly_limit, { decimals: 0 })}
                        </span>
                        <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition">
                          <button
                            onClick={() => {
                              setEditingId(b.id);
                              setEditValue(String(b.monthly_limit));
                            }}
                            className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            title="Edit"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(b)}
                            className="p-1 rounded text-zinc-400 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                    style={{ width: `${Math.min(100, b.utilization_pct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-zinc-400 tabular">
                  <span>
                    {b.remaining >= 0
                      ? `${formatCurrency(b.remaining, { decimals: 0 })} remaining`
                      : `${formatCurrency(Math.abs(b.remaining), { decimals: 0 })} over`}
                  </span>
                  <span className="font-mono">{b.utilization_pct}%</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
