import React, { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Plus,
  Download,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowUpDown,
  Loader2,
} from 'lucide-react';
import { api, getApiError } from '../api/client';
import { formatCurrency } from '../utils/format';
import { MerchantAvatar } from './BrandMark';

const EMPTY_FORM = {
  date: new Date().toISOString().slice(0, 10),
  merchant: '',
  category: 'Groceries',
  amount: '',
  description: '',
};

export default function Transactions({ meta, onDataChanged, triggerToast }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [txType, setTxType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const categories = meta?.categories || [
    'Salary',
    'Rent',
    'Groceries',
    'Restaurants',
    'Utilities',
    'Subscriptions',
    'Medical',
    'Travel',
    'Shopping',
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [search]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20, sort_by: sortBy, sort_dir: sortDir };
      if (debouncedSearch) params.search = debouncedSearch;
      if (category) params.category = category;
      if (txType) params.tx_type = txType;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const res = await api.get('/api/transactions', { params });
      setItems(res.data.items || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.total_pages || 1);
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to load transactions.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, category, txType, dateFrom, dateTo, sortBy, sortDir, triggerToast]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir(col === 'merchant' || col === 'category' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const openAdd = () => {
    setEditingTx(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (tx) => {
    setEditingTx(tx);
    setForm({
      date: tx.date,
      merchant: tx.merchant,
      category: tx.category,
      amount: String(tx.amount),
      description: tx.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const numericAmount = Number(form.amount);
    if (!Number.isFinite(numericAmount) || numericAmount === 0) {
      triggerToast('Enter a valid non-zero amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        date: form.date,
        merchant: form.merchant.trim(),
        category: form.category.trim(),
        amount: numericAmount,
        description: form.description.trim() || undefined,
      };
      if (editingTx) {
        await api.patch(`/api/transactions/${editingTx.id}`, payload);
        triggerToast('Transaction updated.');
      } else {
        await api.post('/api/transactions', payload);
        triggerToast('Transaction added.');
      }
      setModalOpen(false);
      await loadTransactions();
      onDataChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to save transaction.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tx) => {
    if (!window.confirm(`Delete ${tx.merchant} (${formatCurrency(tx.amount)})?`)) return;
    try {
      await api.delete(`/api/transactions/${tx.id}`);
      triggerToast('Transaction deleted.');
      await loadTransactions();
      onDataChanged?.();
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to delete transaction.'), 'error');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (category) params.category = category;
      if (txType) params.tx_type = txType;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const res = await api.get('/api/transactions/export', { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'finsight_transactions_export.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      triggerToast('Export downloaded.');
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to export CSV.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('');
    setTxType('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasFilters = Boolean(search || category || txType || dateFrom || dateTo);

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Transactions</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular">
            {total.toLocaleString()} entries
            {meta?.min_date && meta?.max_date ? ` · ${meta.min_date} to ${meta.max_date}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExport} disabled={exporting || total === 0} className="btn-secondary">
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Export CSV
          </button>
          <button onClick={openAdd} className="btn-primary">
            <Plus size={14} />
            Add entry
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, memo, or ID..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={txType}
            onChange={(e) => {
              setTxType(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All types</option>
            <option value="expense">Outflow</option>
            <option value="income">Inflow</option>
            <option value="anomaly">Flagged</option>
          </select>
          <div className="flex gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="input-field text-[12px] px-2.5"
              title="From date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="input-field text-[12px] px-2.5"
              title="To date"
            />
          </div>
        </div>
        {hasFilters && (
          <button
            onClick={resetFilters}
            className="self-start text-[12px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white underline underline-offset-4"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[780px]">
            <thead className="bg-zinc-50/60 dark:bg-zinc-950/30 border-b border-zinc-200/80 dark:border-zinc-800">
              <tr>
                {[
                  { id: 'merchant', label: 'Merchant' },
                  { id: 'category', label: 'Category' },
                  { id: 'date', label: 'Date' },
                ].map((col) => (
                  <th key={col.id} className="table-header-cell">
                    <button
                      onClick={() => toggleSort(col.id)}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
                    >
                      {col.label}
                      <ArrowUpDown size={11} className={sortBy === col.id ? 'text-zinc-900 dark:text-zinc-100' : 'opacity-40'} />
                    </button>
                  </th>
                ))}
                <th className="table-header-cell">Memo</th>
                <th className="table-header-cell text-right">
                  <button
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
                  >
                    Amount
                    <ArrowUpDown size={11} className={sortBy === 'amount' ? 'text-zinc-900 dark:text-zinc-100' : 'opacity-40'} />
                  </button>
                </th>
                <th className="table-header-cell text-right">Balance</th>
                <th className="table-header-cell text-right w-20" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-zinc-400">
                    <Loader2 size={16} className="animate-spin inline mr-2" />
                    Loading ledger...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-zinc-400">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors group">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <MerchantAvatar name={tx.merchant} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">{tx.merchant}</span>
                            {tx.is_anomaly && (
                              <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                Flagged
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-zinc-400">{tx.transaction_id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-zinc-600 dark:text-zinc-300">{tx.category}</td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-zinc-500 whitespace-nowrap">{tx.date}</td>
                    <td className="px-4 py-2.5 text-[12px] text-zinc-400 max-w-[200px] truncate">
                      {tx.description || '—'}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular font-medium whitespace-nowrap ${
                        tx.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {formatCurrency(tx.amount, { showSign: true })}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[12px] text-zinc-400 tabular whitespace-nowrap">
                      {formatCurrency(tx.balance)}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition">
                        <button
                          onClick={() => openEdit(tx)}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title="Edit"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(tx)}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[12px] text-zinc-500">
          <span className="tabular">
            Page <strong className="text-zinc-900 dark:text-zinc-100">{page}</strong> of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="btn-secondary p-1.5">
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="btn-secondary p-1.5"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-[2px]">
          <div className="surface-card w-full max-w-md p-6 space-y-4 shadow-xl animate-fadeIn">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[16px] text-zinc-900 dark:text-white">
                {editingTx ? 'Edit transaction' : 'New transaction'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400">Date</label>
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input-field" />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400">Amount (- for spend)</label>
                  <input type="number" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="-45.00" className="input-field font-mono" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400">Merchant</label>
                <input type="text" required value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} placeholder="Whole Foods" className="input-field" />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field">
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-400">Memo</label>
                <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional note" className="input-field" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  {editingTx ? 'Save' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
