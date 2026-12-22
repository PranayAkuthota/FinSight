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
  Legend,
} from 'recharts';
import { Repeat } from 'lucide-react';
import { CHART_COLORS, formatCompactCurrency, formatCurrency, formatMonthLabel } from '../utils/format';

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-slate-900 dark:text-white">
            Analytics & Recurring Intel
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Deep spending attribution, merchant concentration, and cadence-based subscription discovery.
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

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="surface-card p-6 lg:col-span-2 h-[360px] flex flex-col">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-4">
            Monthly Inflow vs Outflow
          </h3>
          <div className="flex-1 min-h-0">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={formatCompactCurrency}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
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
                  <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spending" name="Spending" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">No data available.</div>
            )}
          </div>
        </div>

        <div className="surface-card p-6 h-[360px] flex flex-col">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mb-3">
            Category Share
          </h3>
          <div className="flex-1 min-h-0">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="44%"
                    innerRadius={50}
                    outerRadius={78}
                    paddingAngle={3}
                    dataKey="amount"
                    nameKey="category"
                  >
                    {categoryData.map((entry, idx) => (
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
                  <Legend wrapperStyle={{ fontSize: '11px' }} iconType="circle" iconSize={8} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">No data available.</div>
            )}
          </div>
        </div>
      </div>

      {/* Merchants & Category Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card p-6 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Top Outflow Merchants
          </h3>
          {merchantData.length > 0 ? (
            <div className="space-y-3.5">
              {merchantData.map((m) => (
                <div key={m.merchant} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {m.merchant} <span className="font-normal text-slate-400">({m.count} tx)</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular">
                      {formatCurrency(m.amount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                      style={{ width: `${maxMerchant > 0 ? (m.amount / maxMerchant) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No merchant data available.</p>
          )}
        </div>

        <div className="surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Repeat size={16} className="text-indigo-500" />
              Detected Recurring Commitments
            </h3>
            <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 tabular">
              ~{formatCurrency(data?.kpis?.recurring_monthly_estimate || 0)}/mo
            </span>
          </div>
          {recurring.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-2 font-semibold">Merchant</th>
                    <th className="py-2 font-semibold">Cadence</th>
                    <th className="py-2 font-semibold text-right">Avg Charge</th>
                    <th className="py-2 font-semibold text-right">Est. / Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recurring.map((r) => (
                    <tr key={r.merchant}>
                      <td className="py-2.5">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">{r.merchant}</p>
                        <p className="text-[11px] text-slate-400">{r.category}</p>
                      </td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium">
                          {r.cadence}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular">
                        {formatCurrency(r.average_amount)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-white tabular">
                        {formatCurrency(r.annual_estimate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-4">Upload more history (3+ billing cycles) to detect recurring bills.</p>
          )}
        </div>
      </div>
    </div>
  );
}
