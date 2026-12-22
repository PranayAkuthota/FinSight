import React from 'react';
import {
  LayoutDashboard,
  ListOrdered,
  PieChart,
  Wallet,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  TrendingUp,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'analytics', label: 'Analytics', icon: PieChart },
  { id: 'budgets', label: 'Budgets', icon: Wallet },
  { id: 'anomalies', label: 'Anomalies', icon: ShieldAlert },
  { id: 'chat', label: 'Ask AI', icon: Sparkles },
  { id: 'upload', label: 'Import CSV', icon: UploadCloud },
];

export default function Sidebar({ activeTab, setActiveTab, health, pendingAnomalies, mobileOpen, onCloseMobile }) {
  const handleSelect = (id) => {
    setActiveTab(id);
    onCloseMobile?.();
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/30">
              <TrendingUp size={18} />
            </div>
            <div>
              <h1 className="font-display font-bold text-base leading-none text-slate-900 dark:text-white">
                FinSight AI
              </h1>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Intel Platform
              </span>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    size={17}
                    className={active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}
                  />
                  {item.label}
                </span>
                {item.id === 'anomalies' && pendingAnomalies > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 tabular">
                    {pendingAnomalies}
                  </span>
                )}
                {item.id === 'chat' && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                    RAG
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* System Status */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <div className="surface-subtle p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                System Status
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    health?.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                {health?.status === 'ok' ? 'Healthy' : 'Offline'}
              </span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Database</span>
                <span className="font-mono text-slate-700 dark:text-slate-300 uppercase">
                  {health?.database_dialect || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Vector Index</span>
                <span
                  className={
                    health?.faiss_status === 'indexed_and_ready'
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : 'text-amber-600 dark:text-amber-400 font-medium'
                  }
                >
                  {health?.faiss_status === 'indexed_and_ready' ? 'FAISS Ready' : 'Standby'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">AI Engine</span>
                <span
                  className={
                    health?.llm_configured
                      ? 'text-indigo-600 dark:text-indigo-400 font-medium'
                      : 'text-slate-600 dark:text-slate-300 font-medium'
                  }
                >
                  {health?.llm_configured ? health.llm_model : 'Local Hybrid'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
