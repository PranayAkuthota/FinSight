import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  CHART_COLORS,
  TOOLTIP_STYLE,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
} from '../utils/format';
import { MerchantAvatar } from './BrandMark';

export default function Analytics({ data, timeframe, setTimeframe }) {
  const monthlyData = (data?.monthly_spending || []).map((item) => ({
    ...item,
    label: formatMonthLabel(item.month),
  }));
  const categoryData = data?.category_distribution || [];
  const merchantData = data?.top_merchants || [];
  const recurring = data?.detected_recurring || [];
  const maxMerchant = merchantData.length > 0 ? Math.max(...merchantData.map((m) => m.amount)) : 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-zinc-900 dark:text-white">Analytics</h1>
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Spending trends, merchant concentration, and recurring bills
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

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="surface-card p-5 lg:col-span-2 h-[340px] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Monthly comparison</h2>
            <div className="flex items-center gap-4 text-[11px] text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-emerald-500" /> Inflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-zinc-800 dark:bg-zinc-400" /> Outflow
              </span>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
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
                  <Tooltip formatter={(value) => formatCurrency(value)} contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="income" name="Inflow" fill="#10B981" radius={[3, 3, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="spending" name="Outflow" fill="#3F3F46" radius={[3, 3, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-[13px] text-zinc-400">No data available.</div>
            )}
          </div>
        </div>

        <div className="surface-card p-5 h-[340px] flex flex-col">
          <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white mb-2">Category mix</h2>
          {categoryData.length > 0 ? (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={2}
                      dataKey="amount"
                      nameKey="category"
                      stroke="none"
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 overflow-y-auto pr-1 mt-1">
                {categoryData.slice(0, 6).map((cat, idx) => (
                  <div key={cat.category} className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-300 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {cat.category}
                    </span>
                    <span className="font-mono tabular text-zinc-500">{cat.percentage}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[13px] text-zinc-400">No data available.</div>
          )}
        </div>
      </div>

      {/* Merchants & Recurring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card p-5 space-y-4">
          <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Top merchants</h2>
          {merchantData.length > 0 ? (
            <div className="space-y-3">
              {merchantData.map((m) => (
                <div key={m.merchant} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                      <MerchantAvatar name={m.merchant} />
                      {m.merchant}
                      <span className="text-zinc-400 font-normal">({m.count})</span>
                    </span>
                    <span className="font-mono tabular font-medium text-zinc-900 dark:text-white">
                      {formatCurrency(m.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-zinc-900 dark:bg-zinc-200 transition-all duration-500"
                      style={{ width: `${maxMerchant > 0 ? (m.amount / maxMerchant) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-zinc-400">No merchant data available.</p>
          )}
        </div>

        <div className="surface-card overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">Recurring bills</h2>
            <span className="text-[12px] font-mono tabular text-zinc-500">
              {formatCurrency(data?.kpis?.recurring_monthly_estimate || 0)}/mo
            </span>
          </div>
          {recurring.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-zinc-50/50 dark:bg-zinc-950/30 border-b border-zinc-100 dark:border-zinc-800/80">
                  <tr>
                    <th className="table-header-cell">Merchant</th>
                    <th className="table-header-cell">Cycle</th>
                    <th className="table-header-cell text-right">Annual est.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {recurring.map((r) => (
                    <tr key={r.merchant}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <MerchantAvatar name={r.merchant} />
                          <div>
                            <p className="font-medium text-zinc-900 dark:text-zinc-100">{r.merchant}</p>
                            <p className="text-[11px] text-zinc-400">{r.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-500">{r.cadence}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular font-medium text-zinc-900 dark:text-zinc-100">
                        {formatCurrency(r.annual_estimate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-5 text-[13px] text-zinc-400">Upload 3+ billing cycles to detect recurring charges.</p>
          )}
        </div>
      </div>
    </div>
  );
}
