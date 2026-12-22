import React from 'react';
import { ArrowUpRight, ChevronRight, Upload } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CHART_COLORS,
  TOOLTIP_STYLE,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
} from '../utils/format';
import { MerchantAvatar } from './BrandMark';

export default function OverviewDashboard({
  user,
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
  const categoryData = (data?.category_distribution || []).slice(0, 6);
  const recurring = (data?.detected_recurring || []).slice(0, 4);
  const budgetItems = (budgets?.items || []).slice(0, 5);
  const firstName = (user?.full_name || 'there').split(' ')[0];

  if (loading && !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-7 w-56 bg-zinc-200 dark:bg-zinc-800 rounded-md" />
        <div className="h-24 bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-80 bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
          <div className="h-80 bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
        </div>
      </div>
    );
  }

  if (kpis.total_transactions === 0 && timeframe === 'all') {
    return (
      <div className="surface-card p-12 text-center max-w-lg mx-auto mt-12 space-y-4 animate-fadeIn">
        <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">No transactions yet</h2>
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
          Import a bank statement CSV or add an entry manually to populate your cash flow overview.
        </p>
        <div className="flex justify-center gap-2.5 pt-2">
          <button onClick={() => setActiveTab('upload')} className="btn-primary">
            <Upload size={14} />
            Import CSV
          </button>
          <button onClick={() => setActiveTab('transactions')} className="btn-secondary">
            Add manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">
            Welcome back, {firstName}
          </h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular">
            {kpis.total_transactions.toLocaleString()} transactions across the selected period
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 self-start">
          {[
            { id: '3m', label: '3M' },
            { id: '6m', label: '6M' },
            { id: '12m', label: '12M' },
            { id: 'all', label: 'All' },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setTimeframe(opt.id)}
              className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition ${
                timeframe === opt.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified hairline-divided KPI strip (Mercury / Stripe pattern) */}
      <div className="surface-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-zinc-800">
        <div className="p-5">
          <p className="text-[12px] text-zinc-500 dark:text-zinc-400 font-medium">Net cash flow</p>
          <p className="text-[22px] font-semibold font-mono tabular text-zinc-900 dark:text-white mt-1.5">
            {formatCurrency(kpis.net_cash_flow, { showSign: true, decimals: 0 })}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1 tabular">
            Savings rate{' '}
            <span className={kpis.savings_rate >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {kpis.savings_rate.toFixed(1)}%
            </span>
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-zinc-500 dark:text-zinc-400 font-medium">Total inflow</p>
          <p className="text-[22px] font-semibold font-mono tabular text-emerald-600 dark:text-emerald-400 mt-1.5">
            {formatCurrency(kpis.total_income, { decimals: 0 })}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">Deposits & payroll</p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-zinc-500 dark:text-zinc-400 font-medium">Total outflow</p>
          <p className="text-[22px] font-semibold font-mono tabular text-zinc-900 dark:text-white mt-1.5">
            {formatCurrency(kpis.total_spending, { decimals: 0 })}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1 tabular">
            Avg ticket {formatCurrency(kpis.average_spending)}
          </p>
        </div>

        <button
          onClick={() => setActiveTab('anomalies')}
          className="p-5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition rounded-b-xl lg:rounded-b-none lg:rounded-r-xl group"
        >
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400 font-medium">Needs review</p>
            <ArrowUpRight size={14} className="text-zinc-300 group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition" />
          </div>
          <p className="text-[22px] font-semibold font-mono tabular text-zinc-900 dark:text-white mt-1.5">
            {kpis.pending_anomalies}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1 tabular">
            {kpis.anomalies_count} total flagged · {formatCompactCurrency(kpis.recurring_monthly_estimate)}/mo recurring
          </p>
        </button>
      </div>

      {/* Main chart + Category list */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="surface-card p-5 lg:col-span-2 flex flex-col h-[340px]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Cash flow</h2>
            <div className="flex items-center gap-4 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Inflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-zinc-400 dark:bg-zinc-500" />
                Outflow
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="inflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="outflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#71717A" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#71717A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  className="text-zinc-200/80 dark:text-zinc-800/80"
                />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={formatCompactCurrency}
                  tick={{ fontSize: 11, fill: '#A1A1AA' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip formatter={(value, name) => [formatCurrency(value), name]} contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Inflow"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#inflowGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="spending"
                  name="Outflow"
                  stroke="#71717A"
                  strokeWidth={1.75}
                  fill="url(#outflowGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5 flex flex-col h-[340px]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Top categories</h2>
            <button
              onClick={() => setActiveTab('analytics')}
              className="text-[12px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition"
            >
              Details
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-between gap-3 overflow-y-auto pr-0.5">
            {categoryData.length > 0 ? (
              categoryData.map((cat, idx) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">{cat.category}</span>
                    <span className="font-mono tabular text-zinc-500 dark:text-zinc-400">
                      <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                        {formatCompactCurrency(cat.amount)}
                      </span>{' '}
                      · {cat.percentage}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(2, cat.percentage)}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-zinc-400 m-auto">No expenses recorded.</p>
            )}
          </div>
        </div>
      </div>

      {/* Budgets + Recurring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Monthly budgets</h2>
              <p className="text-[12px] text-zinc-400">{budgets?.month || 'Current month'}</p>
            </div>
            <button
              onClick={() => setActiveTab('budgets')}
              className="text-[12px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-0.5 transition"
            >
              Manage <ChevronRight size={13} />
            </button>
          </div>
          {budgetItems.length > 0 ? (
            <div className="space-y-3">
              {budgetItems.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-zinc-900 dark:bg-zinc-200';
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex justify-between text-[12px]">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">{b.category}</span>
                      <span className="font-mono tabular text-zinc-500 dark:text-zinc-400">
                        <span className="text-zinc-900 dark:text-white">{formatCurrency(b.spent, { decimals: 0 })}</span> /{' '}
                        {formatCurrency(b.monthly_limit, { decimals: 0 })}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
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
            <p className="text-[13px] text-zinc-400 py-4">No limits set yet.</p>
          )}
        </div>

        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Recurring charges</h2>
              <p className="text-[12px] text-zinc-400 tabular">
                ~{formatCurrency(kpis.recurring_monthly_estimate)} estimated monthly
              </p>
            </div>
            <button
              onClick={() => setActiveTab('analytics')}
              className="text-[12px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-0.5 transition"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {recurring.length > 0 ? (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {recurring.map((r) => (
                <div key={r.merchant} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MerchantAvatar name={r.merchant} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {r.merchant}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {r.cadence} · {r.category}
                      </p>
                    </div>
                  </div>
                  <span className="text-[13px] font-mono tabular font-medium text-zinc-900 dark:text-zinc-100 shrink-0">
                    {formatCurrency(r.average_amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-zinc-400 py-4">Upload more history to identify recurring charges.</p>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Recent activity</h2>
          <button
            onClick={() => setActiveTab('transactions')}
            className="text-[12px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-0.5 transition"
          >
            All transactions <ChevronRight size={13} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead className="border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/30">
              <tr>
                <th className="table-header-cell">Merchant</th>
                <th className="table-header-cell">Category</th>
                <th className="table-header-cell">Date</th>
                <th className="table-header-cell text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-[13px]">
              {(recentTransactions || []).slice(0, 6).map((tx) => (
                <tr key={tx.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <MerchantAvatar name={tx.merchant} />
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">{tx.merchant}</span>
                      {tx.is_anomaly && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                          Flagged
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{tx.category}</td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-zinc-400">{tx.date}</td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono tabular font-medium ${
                      tx.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {formatCurrency(tx.amount, { showSign: true })}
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
