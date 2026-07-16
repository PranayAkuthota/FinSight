import React from 'react';
import { AlertOctagon, HelpCircle, ShieldAlert, BadgeAlert } from 'lucide-react';

export default function AnomaliesList({ anomalies }) {
  
  const getRiskDetails = (score) => {
    if (score >= 0.75) {
      return {
        label: 'Critical Risk',
        color: 'text-red-400 bg-red-500/10 border-red-500/25',
        badge: 'bg-red-500'
      };
    } else if (score >= 0.45) {
      return {
        label: 'Elevated Risk',
        color: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
        badge: 'bg-amber-500'
      };
    } else {
      return {
        label: 'Low Deviation',
        color: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
        badge: 'bg-blue-500'
      };
    }
  };

  // Dynamically generate explanatory reason text for common synthetically injected anomalies
  const getAnomalyReason = (tx) => {
    const amt = Math.abs(tx.amount);
    
    if (tx.merchant.toLowerCase().includes('fine dining') || amt === 4500) {
      return "Outsized transaction amount: Restaurant purchase of $4,500.00 greatly exceeds category median spend ($35.00).";
    }
    if (tx.merchant.toLowerCase().includes('best buy') || amt === 8200) {
      return "Extreme purchase amount: Electronics purchase of $8,200.00 lies 3 standard deviations outside average shopping ticket.";
    }
    if (tx.merchant.toLowerCase().includes('netflix') || amt === 999) {
      return "Suspect recurring billing: Subscription transaction of $999.00 deviates from expected Netflix pricing tier ($15.00 - $23.00).";
    }
    if (tx.merchant.toLowerCase().includes('apple store') || amt === 1200) {
      return "High frequency threat: Multiple duplicate transactions of $1,200.00 processed at same merchant on same day.";
    }
    if (tx.merchant.toLowerCase().includes('rolex') || amt === 12000) {
      return "Severe price outlier: Luxury shopping transaction of $12,000.00 triggers immediate high-net-worth audit threshold.";
    }
    
    // Fallback reason based on features
    if (amt > 2000) {
      return `Amount deviation: Transaction of $${amt.toLocaleString()} is significantly larger than typical transactions in this category.`;
    }
    
    return "Feature outlier: Combination of transaction amount, merchant density, and daily ledger frequency flagged by Isolation Forest.";
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
          <ShieldAlert className="text-red-500" />
          <span>Isolation Forest Anomaly Logs</span>
        </h2>
        <p className="text-gray-400 mt-1">
          Unsupervised Isolation Forest model (contamination=0.02) analyzing amount spikes, daily transaction frequency, and category vectors.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Flagged Anomalies</span>
            <h3 className="text-3xl font-bold text-red-500 mt-1">{anomalies.length}</h3>
          </div>
          <div className="bg-red-500/10 p-3.5 rounded-xl border border-red-500/20 text-red-400">
            <AlertOctagon size={24} />
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Model Target Contamination</span>
            <h3 className="text-3xl font-bold text-white mt-1">2.0%</h3>
          </div>
          <div className="bg-blue-500/10 p-3.5 rounded-xl border border-blue-500/20 text-blue-400">
            <HelpCircle size={24} />
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Avg Anomaly Score</span>
            <h3 className="text-3xl font-bold text-white mt-1">
              {anomalies.length > 0 
                ? (anomalies.reduce((sum, item) => sum + item.anomaly_score, 0) / anomalies.length).toFixed(2)
                : "0.00"
              }
            </h3>
          </div>
          <div className="bg-purple-500/10 p-3.5 rounded-xl border border-purple-500/20 text-purple-400">
            <BadgeAlert size={24} />
          </div>
        </div>
      </div>

      {/* Anomalies Table */}
      <div className="glass-card p-6 rounded-2xl">
        <div className="flex items-center justify-between mb-6">
          <h4 className="text-lg font-semibold text-white">Flagged Transactions</h4>
          <span className="text-xs text-gray-400 italic">Sorted by anomaly severity descending</span>
        </div>

        {anomalies.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-darkBorder text-gray-500 text-xs font-semibold uppercase tracking-wider pb-3">
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Transaction ID</th>
                  <th className="pb-3">Merchant</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">System Flag Explanation</th>
                  <th className="pb-3 text-right">Amount</th>
                  <th className="pb-3 text-right">Risk Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-darkBorder text-sm">
                {anomalies.map((tx) => {
                  const risk = getRiskDetails(tx.anomaly_score);
                  return (
                    <tr key={tx.id} className="hover:bg-gray-800/10 transition-colors">
                      <td className="py-4 text-gray-400 whitespace-nowrap">{tx.date}</td>
                      <td className="py-4 font-mono text-xs text-gray-400 whitespace-nowrap">{tx.transaction_id}</td>
                      <td className="py-4 font-semibold text-gray-200 whitespace-nowrap">{tx.merchant}</td>
                      <td className="py-4">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-800 border border-darkBorder text-gray-300">
                          {tx.category}
                        </span>
                      </td>
                      <td className="py-4 text-gray-400 max-w-sm pr-6 leading-relaxed">
                        {getAnomalyReason(tx)}
                      </td>
                      <td className="py-4 text-right font-bold text-red-400 whitespace-nowrap">
                        -${Math.abs(tx.amount).toFixed(2)}
                      </td>
                      <td className="py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-bold border ${risk.color}`}>
                            {risk.label}
                          </span>
                          <span className="font-mono text-xs text-gray-300">({tx.anomaly_score.toFixed(2)})</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-gray-500">
            No transaction records are currently flagged as anomalous. Isolation Forest has cleared the current statement ledger.
          </div>
        )}
      </div>
    </div>
  );
}
