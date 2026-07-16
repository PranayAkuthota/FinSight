import React, { useState } from 'react';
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
  Cell,
  Legend
} from 'recharts';
import { Filter, Search, ChevronLeft, ChevronRight } from 'lucide-react';

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4'];

export default function Analytics({ data, transactions, page, setPage, filterCategory, setFilterCategory, filterMerchant, setFilterMerchant }) {
  const [searchTerm, setSearchTerm] = useState('');
  
  const monthlyData = data?.monthly_spending || [];
  const categoryData = data?.category_distribution || [];
  const merchantData = data?.top_merchants || [];

  // Filter transactions locally based on search term
  const filteredTransactions = transactions?.filter(tx => {
    const term = searchTerm.toLowerCase();
    return (
      tx.merchant.toLowerCase().includes(term) ||
      tx.category.toLowerCase().includes(term) ||
      (tx.description && tx.description.toLowerCase().includes(term))
    );
  }) || [];

  // Extract unique categories and merchants for the dropdown filter options from transaction history
  // Typically we should let users select from a list. Let's make static filter codes based on our standard seeder categories
  const categoriesList = ["Salary", "Rent", "Groceries", "Restaurants", "Utilities", "Subscriptions", "Medical", "Travel", "Shopping"];

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-white">Advanced Analytics & Ledger</h2>
        <p className="text-gray-400 mt-1">Detailed spending breakouts, cash flow trends, and complete ledger index search.</p>
      </div>

      {/* Advanced Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        
        {/* Category Breakdown Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col h-96">
          <h4 className="text-lg font-semibold text-white mb-6">Spending by Category</h4>
          <div className="flex-1 min-h-0 relative">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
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
                  <Legend 
                    layout="horizontal" 
                    verticalAlign="bottom" 
                    align="center"
                    iconSize={8}
                    iconType="circle"
                    wrapperStyle={{ color: '#9CA3AF', fontSize: '11px', bottom: 0 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">No data parsed yet.</div>
            )}
          </div>
        </div>

        {/* Cash Flow Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col h-96">
          <h4 className="text-lg font-semibold text-white mb-6">Inflow vs Outflow Trend</h4>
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
                  <Bar dataKey="income" name="Income" fill="#10B981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="spending" name="Spending" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">No trend data available.</div>
            )}
          </div>
        </div>

        {/* Top Merchants Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col h-96">
          <h4 className="text-lg font-semibold text-white mb-6">Top Outflow Merchants</h4>
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-4">
            {merchantData.length > 0 ? (
              merchantData.map((m, idx) => {
                const maxAmount = Math.max(...merchantData.map(item => item.amount));
                const percentageWidth = maxAmount > 0 ? (m.amount / maxAmount) * 100 : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-gray-300">{m.merchant}</span>
                      <span className="font-semibold text-white">${m.amount.toFixed(2)}</span>
                    </div>
                    {/* Visual bar tracker */}
                    <div className="w-full bg-darkBg h-2.5 rounded-full overflow-hidden border border-darkBorder">
                      <div 
                        className="bg-blue-600 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${percentageWidth}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">No merchant logs.</div>
            )}
          </div>
        </div>
      </div>

      {/* Database Interactive Ledger Search */}
      <div className="glass-card p-6 rounded-2xl">
        <h4 className="text-lg font-semibold text-white mb-6">General Ledger Index</h4>
        
        {/* Search & Filter Controls */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-6">
          <div className="relative w-full md:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search merchants, description..."
              className="w-full bg-darkBg border border-darkBorder rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 transition text-white placeholder-gray-500"
            />
          </div>
          
          <div className="flex w-full md:w-auto gap-4 items-center justify-end">
            <Filter size={16} className="text-gray-500 hidden md:block" />
            <select
              value={filterCategory}
              onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
              className="bg-darkBg border border-darkBorder text-gray-300 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:border-blue-500 transition w-full md:w-48"
            >
              <option value="">All Categories</option>
              {categoriesList.map((cat, idx) => (
                <option key={idx} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-darkBorder text-gray-500 text-xs font-semibold uppercase tracking-wider pb-3">
                <th className="pb-3">Date</th>
                <th className="pb-3">Transaction ID</th>
                <th className="pb-3">Merchant</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Description</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-darkBorder text-sm">
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-800/10 transition-colors">
                    <td className="py-3.5 text-gray-400">{tx.date}</td>
                    <td className="py-3.5 font-mono text-xs text-gray-400">{tx.transaction_id}</td>
                    <td className="py-3.5 font-medium text-gray-200">{tx.merchant}</td>
                    <td className="py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-800 border border-darkBorder text-gray-300">
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-3.5 text-gray-400 max-w-xs truncate">{tx.description || '-'}</td>
                    <td className={`py-3.5 text-right font-semibold ${tx.amount > 0 ? 'text-emerald-400' : 'text-gray-200'}`}>
                      {tx.amount > 0 ? `+$${tx.amount.toFixed(2)}` : `-$${Math.abs(tx.amount).toFixed(2)}`}
                    </td>
                    <td className="py-3.5 text-right text-gray-400 font-medium">${tx.balance.toFixed(2)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-gray-500">No transactions match your search search criteria.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex justify-between items-center mt-6 pt-4 border-t border-darkBorder">
          <span className="text-xs text-gray-500">Showing page {page}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(prev => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg bg-darkCard border border-darkBorder text-gray-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setPage(prev => prev + 1)}
              disabled={filteredTransactions.length < 50}
              className="p-2 rounded-lg bg-darkCard border border-darkBorder text-gray-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
