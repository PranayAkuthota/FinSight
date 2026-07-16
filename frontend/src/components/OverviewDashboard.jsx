import React from 'react';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  DollarSign, 
  AlertTriangle, 
  TrendingUp, 
  Briefcase,
  TrendingDown
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4'];

export default function OverviewDashboard({ data, transactions, setActiveTab }) {
  const kpis = data?.kpis || {
    total_transactions: 0,
    total_spending: 0,
    average_spending: 0,
    anomalies_count: 0
  };

  const monthlyData = data?.monthly_spending || [];
  const categoryData = data?.category_distribution || [];
  
  // Format transactions list
  const recentTransactions = transactions?.slice(0, 5) || [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Dashboard Welcome Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">Financial Dashboard</h2>
          <p className="text-gray-400 mt-1">Real-time LLM-powered RAG analytics and anomaly logs.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Transactions */}
        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Total Transactions</span>
            <h3 className="text-3xl font-bold text-white mt-1">{kpis.total_transactions}</h3>
          </div>
          <div className="bg-blue-500/10 p-3.5 rounded-xl border border-blue-500/20 text-blue-400">
            <Briefcase size={24} />
          </div>
        </div>

        {/* Total Spending */}
        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Total Outflow</span>
            <h3 className="text-3xl font-bold text-white mt-1">${kpis.total_spending.toLocaleString()}</h3>
          </div>
          <div className="bg-red-500/10 p-3.5 rounded-xl border border-red-500/20 text-red-400">
            <ArrowDownLeft size={24} />
          </div>
        </div>

        {/* Avg Spend */}
        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Average Ticket</span>
            <h3 className="text-3xl font-bold text-white mt-1">${kpis.average_spending.toLocaleString()}</h3>
          </div>
          <div className="bg-emerald-500/10 p-3.5 rounded-xl border border-emerald-500/20 text-emerald-400">
            <TrendingDown size={24} />
          </div>
        </div>

        {/* Flagged Anomalies */}
        <div className="glass-card p-6 rounded-2xl flex items-center justify-between cursor-pointer" onClick={() => setActiveTab('anomalies')}>
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Anomalies Detected</span>
            <h3 className="text-3xl font-bold text-red-500 mt-1">{kpis.anomalies_count}</h3>
          </div>
          <div className={`p-3.5 rounded-xl border ${kpis.anomalies_count > 0 ? 'bg-red-500/20 border-red-500/30 text-red-400 animate-pulse' : 'bg-gray-500/10 border-gray-500/20 text-gray-400'}`}>
            <AlertTriangle size={24} />
          </div>
        </div>
      </div>

      {/* Mini-Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cash Flow Chart */}
        <div className="glass-card p-6 rounded-2xl lg:col-span-2 flex flex-col h-96">
          <div className="flex justify-between items-center mb-6">
            <h4 className="text-lg font-semibold text-white">Monthly Net Inflow vs Outflow</h4>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-400">Cash Flow</span>
          </div>
          <div className="flex-1 min-h-0">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" stroke="#6B7280" tickLine={false} />
                  <YAxis stroke="#6B7280" tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#151B2C', borderColor: '#222C44', borderRadius: '12px' }}
                    labelStyle={{ color: '#9CA3AF' }}
                    itemStyle={{ color: '#F3F4F6' }}
                  />
                  <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spending" name="Spending" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">No monthly data parsed yet.</div>
            )}
          </div>
        </div>

        {/* Category Share Chart */}
        <div className="glass-card p-6 rounded-2xl flex flex-col h-96">
          <div className="flex justify-between items-center mb-6">
            <h4 className="text-lg font-semibold text-white">Spending Share</h4>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/25 text-purple-400">Category Share</span>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center relative">
            {categoryData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="amount"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value) => `$${Number(value).toFixed(2)}`}
                      contentStyle={{ backgroundColor: '#151B2C', borderColor: '#222C44', borderRadius: '12px' }}
                      itemStyle={{ color: '#F3F4F6' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center text */}
                <div className="absolute flex flex-col items-center">
                  <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Top Spend</span>
                  <span className="text-base font-bold text-white truncate max-w-[110px]">
                    {categoryData[0]?.category || 'N/A'}
                  </span>
                </div>
              </>
            ) : (
              <div className="text-gray-500">No data parsed yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions List */}
      <div className="glass-card p-6 rounded-2xl">
        <div className="flex justify-between items-center mb-6">
          <h4 className="text-lg font-semibold text-white">Recent Transactions</h4>
          <button 
            onClick={() => setActiveTab('analytics')} 
            className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            View All Ledger
          </button>
        </div>
        
        {recentTransactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-darkBorder text-gray-500 text-xs font-semibold uppercase tracking-wider pb-3">
                  <th className="pb-3">Date</th>
                  <th className="pb-3">ID</th>
                  <th className="pb-3">Merchant</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3 text-right">Amount</th>
                  <th className="pb-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-darkBorder text-sm">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-800/10 transition-colors">
                    <td className="py-3.5 text-gray-400">{tx.date}</td>
                    <td className="py-3.5 font-mono text-xs text-gray-400">{tx.transaction_id}</td>
                    <td className="py-3.5 font-medium text-gray-200">{tx.merchant}</td>
                    <td className="py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-800 border border-darkBorder text-gray-300">
                        {tx.category}
                      </span>
                    </td>
                    <td className={`py-3.5 text-right font-semibold ${tx.amount > 0 ? 'text-emerald-400' : 'text-gray-200'}`}>
                      {tx.amount > 0 ? `+$${tx.amount.toFixed(2)}` : `-$${Math.abs(tx.amount).toFixed(2)}`}
                    </td>
                    <td className="py-3.5 text-right">
                      {tx.is_anomaly ? (
                        <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-red-500/15 border border-red-500/25 text-red-400">
                          Anomaly
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
                          Normal
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-gray-500">
            No transaction records found. Try uploading a statement CSV.
          </div>
        )}
      </div>
    </div>
  );
}
