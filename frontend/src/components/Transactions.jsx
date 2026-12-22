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
    }, 280);
    return () => clearTimeout(timer);
  }, [search]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: 20,
        sort_by: sortBy,
        sort_dir: sortDir,
      };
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
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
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
      triggerToast('Enter a valid non-zero amount (use negative for expenses).', 'error');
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
        triggerToast('Transaction updated and anomaly model refreshed.');
      } else {
        await api.post('/api/transactions', payload);
        triggerToast('Transaction added and scored by ML detector.');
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
      triggerToast('CSV export downloaded.');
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
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">
            Transactions Ledger
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Server-side search, filtering, sorting, full CRUD, and formula-safe CSV export.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={handleExport} disabled={exporting || total === 0} className="btn-secondary">
            {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
            Export CSV
          </button>
          <button onClick={openAdd} className="btn-primary">
            <Plus size={16} />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="surface-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant, description, ID..."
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
            <option value="">All Categories</option>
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
            <option value="">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
            <option value="anomaly">Anomalies Only</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="input-field text-xs px-2.5"
              title="From date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="input-field text-xs px-2.5"
              title="To date"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular">
            Showing <strong className="text-slate-800 dark:text-slate-200">{items.length}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{total.toLocaleString()}</strong> matching records
          </span>
          {hasFilters && (
            <button onClick={resetFilters} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline">
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[820px]">
            <thead className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/70 dark:border-slate-800">
              <tr>
                {[
                  { id: 'date', label: 'Date' },
                  { id: 'merchant', label: 'Merchant' },
                  { id: 'category', label: 'Category' },
                ].map((col) => (
                  <th key={col.id} className="table-header-cell">
                    <button
                      onClick={() => toggleSort(col.id)}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition"
                    >
                      {col.label}
                      <ArrowUpDown size={12} className={sortBy === col.id ? 'text-indigo-500' : 'opacity-40'} />
                    </button>
                  </th>
                ))}
                <th className="table-header-cell">Description</th>
                <th className="table-header-cell text-right">
                  <button
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition"
                  >
                    Amount
                    <ArrowUpDown size={12} className={sortBy === 'amount' ? 'text-indigo-500' : 'opacity-40'} />
                  </button>
                </th>
                <th className="table-header-cell text-right">Balance</th>
                <th className="table-header-cell text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-slate-400">
                    <Loader2 size={20} className="animate-spin inline mr-2" />
                    Loading ledger...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-slate-400">
                    No transactions match your current filters.
                  </td>
                </tr>
              ) : (
                items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.date}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{tx.merchant}</span>
                        {tx.is_anomaly && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300">
                            ML
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">{tx.transaction_id}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {tx.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate text-xs">
                      {tx.description || '—'}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular whitespace-nowrap ${
                        tx.amount > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatCurrency(tx.amount, { showSign: true })}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular whitespace-nowrap">
                      {formatCurrency(tx.balance)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular">
            Page <strong className="text-slate-800 dark:text-slate-200">{page}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-200">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary px-2.5 py-1.5"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="btn-secondary px-2.5 py-1.5"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="surface-card w-full max-w-md p-6 space-y-5 shadow-elevated animate-fadeIn">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {editingTx ? 'Edit Transaction' : 'Add Transaction'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Date</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Amount (+ income, - expense)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="-45.00"
                    className="input-field font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Merchant</label>
                <input
                  type="text"
                  required
                  value={form.merchant}
                  onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                  placeholder="Whole Foods"
                  className="input-field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional memo..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editingTx ? 'Save Changes' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

