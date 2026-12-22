import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  ShieldAlert,
  Wallet,
  Repeat,
  ChevronRight,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { CHART_COLORS, formatCompactCurrency, formatCurrency, formatMonthLabel } from '../utils/format';

export default function OverviewDashboard({
  data,
  recentTransactions,
  budgets,
  timeframe,
  setTimeframe,
  setActiveTab,
  loading,
}) {
  const kpis = data?.kpis || {
    total_transactions: 0,
    total_income: 0,
    total_spending: 0,
    net_cash_flow: 0,
    savings_rate: 0,
    average_spending: 0,
    anomalies_count: 0,
    pending_anomalies: 0,
    recurring_monthly_estimate: 0,
  };

  const monthlyData = (data?.monthly_spending || []).map((item) => ({
    ...item,
    label: formatMonthLabel(item.month),
  }));
  const categoryData = data?.category_distribution || [];
  const recurring = (data?.detected_recurring || []).slice(0, 4);
  const budgetItems = (budgets?.items || []).slice(0, 4);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  const isEmpty = kpis.total_transactions === 0 && timeframe === 'all';

  if (isEmpty) {
    return (
      <div className="surface-card p-12 text-center max-w-2xl mx-auto mt-10 space-y-5 animate-fadeIn">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <UploadCloud size={28} />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
            Your workspace is ready
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Import a bank statement CSV or add your first transaction to activate cash flow analytics,
            budgeting, Isolation Forest anomaly detection, and the AI copilot.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button onClick={() => setActiveTab('upload')} className="btn-primary">
            <UploadCloud size={16} />
            Import CSV Statement
          </button>
          <button onClick={() => setActiveTab('transactions')} className="btn-secondary">
            Add Transaction Manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">
            Financial Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time cash flow, budget utilization, and anomaly alerts across {kpis.total_transactions.toLocaleString()} transactions.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {[
            { id: '3m', label: '3M' },
            { id: '6m', label: '6M' },
            { id: '12m', label: '12M' },
            { id: 'all', label: 'All' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setTimeframe(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                timeframe === opt.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Net Cash Flow
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Wallet size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-display font-bold tabular text-slate-900 dark:text-white">
              {formatCurrency(kpis.net_cash_flow, { showSign: true })}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular">
              Inflow <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{formatCompactCurrency(kpis.total_income)}</span>
              {' · '}Outflow <span className="text-rose-600 dark:text-rose-400 font-semibold">{formatCompactCurrency(kpis.total_spending)}</span>
            </p>
          </div>
        </div>

        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Savings Rate
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <PiggyBank size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-display font-bold tabular text-slate-900 dark:text-white">
              {kpis.savings_rate.toFixed(1)}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular flex items-center gap-1">
              {kpis.savings_rate >= 0 ? (
                <ArrowUpRight size={13} className="text-emerald-500" />
              ) : (
                <ArrowDownRight size={13} className="text-rose-500" />
              )}
              Avg expense ticket: {formatCurrency(kpis.average_spending)}
            </p>
          </div>
        </div>

        <div
          className="surface-card p-5 space-y-3 cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-700 transition"
          onClick={() => setActiveTab('analytics')}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recurring / Month
            </span>
            <span className="p-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Repeat size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-display font-bold tabular text-slate-900 dark:text-white">
              {formatCurrency(kpis.recurring_monthly_estimate)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {data?.detected_recurring?.length || 0} recurring bills detected
            </p>
          </div>
        </div>

        <div
          className="surface-card p-5 space-y-3 cursor-pointer hover:border-rose-300 dark:hover:border-rose-700 transition"
          onClick={() => setActiveTab('anomalies')}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Anomalies Pending
            </span>
            <span className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <ShieldAlert size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-display font-bold tabular text-rose-600 dark:text-rose-400">
              {kpis.pending_anomalies}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {kpis.anomalies_count} total flagged by Isolation Forest
            </p>
          </div>
        </div>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="surface-card p-6 lg:col-span-2 flex flex-col h-[360px]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Cash Flow Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Monthly inflow, outflow, and net balance</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Spending
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-500 rounded" /> Net
              </span>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value, name) => [formatCurrency(value), name]}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="spending" name="Spending" fill="#4F46E5" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Line type="monotone" dataKey="net" name="Net Cash Flow" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-6 flex flex-col h-[360px]">
          <div className="mb-3">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Spending Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Share by outflow category</p>
          </div>
          <div className="h-44 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData.slice(0, 6)}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={3}
                  dataKey="amount"
                  nameKey="category"
                >
                  {categoryData.slice(0, 6).map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Top</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[96px]">
                {categoryData[0]?.category || '—'}
              </span>
            </div>
          </div>
          <div className="mt-3 space-y-2 overflow-y-auto pr-1">
            {categoryData.slice(0, 5).map((cat, idx) => (
              <div key={cat.category} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  {cat.category}
                </span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular">
                  {cat.percentage}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secondary Row: Budgets Snapshot + Recurring + Ask AI CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Monthly Budgets ({budgets?.month || 'Current'})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Overall utilization: {budgets?.overall_utilization_pct || 0}%
              </p>
            </div>
            <button
              onClick={() => setActiveTab('budgets')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              Manage <ChevronRight size={14} />
            </button>
          </div>
          {budgetItems.length > 0 ? (
            <div className="space-y-3.5">
              {budgetItems.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{b.category}</span>
                      <span className="font-mono tabular text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-900 dark:text-white">{formatCurrency(b.spent, { decimals: 0 })}</strong> /{' '}
                        {formatCurrency(b.monthly_limit, { decimals: 0 })}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.min(100, b.utilization_pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-4">No budgets set yet. Configure spending caps in the Budgets tab.</p>
          )}
        </div>

        <div className="surface-card p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Detected Subscriptions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auto-identified recurring cadence across your ledger
                </p>
              </div>
              <button
                onClick={() => setActiveTab('analytics')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                View all <ChevronRight size={14} />
              </button>
            </div>
            {recurring.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recurring.map((r) => (
                  <div key={r.merchant} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{r.merchant}</p>
                      <p className="text-[11px] text-slate-400">
                        {r.category} · {r.cadence} · Last {r.last_date}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular">
                      {formatCurrency(r.average_amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-4">Not enough recurring history detected yet.</p>
            )}
          </div>

          <button
            onClick={() => setActiveTab('chat')}
            className="w-full flex items-center justify-between p-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-semibold transition shadow-sm"
          >
            <span className="flex items-center gap-2">
              <Sparkles size={16} />
              Ask AI about spending, budgets, or anomalies
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Recent Activity
          </h3>
          <button
            onClick={() => setActiveTab('transactions')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            Open Full Ledger <ChevronRight size={14} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[640px]">
            <thead className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="table-header-cell">Date</th>
                <th className="table-header-cell">Merchant</th>
                <th className="table-header-cell">Category</th>
                <th className="table-header-cell text-right">Amount</th>
                <th className="table-header-cell text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {(recentTransactions || []).slice(0, 6).map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{tx.date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{tx.merchant}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {tx.category}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-semibold tabular ${
                      tx.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {formatCurrency(tx.amount, { showSign: true })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {tx.is_anomaly ? (
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300">
                        Anomaly
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        Normal
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
