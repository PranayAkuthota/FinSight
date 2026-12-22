import React from 'react';
import {
  Home,
  ArrowLeftRight,
  BarChart3,
  Target,
  AlertCircle,
  MessageSquareText,
  Upload,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';

const MAIN_NAV = [
  { id: 'dashboard', label: 'Overview', icon: Home },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'budgets', label: 'Budgets', icon: Target },
  { id: 'anomalies', label: 'Review Queue', icon: AlertCircle },
];

const TOOLS_NAV = [
  { id: 'chat', label: 'Assistant', icon: MessageSquareText },
  { id: 'upload', label: 'Import CSV', icon: Upload },
];

export default function Sidebar({ activeTab, setActiveTab, health, pendingAnomalies, mobileOpen, onCloseMobile }) {
  const handleSelect = (id) => {
    setActiveTab(id);
    onCloseMobile?.();
  };

  const renderGroup = (items) =>
    items.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      return (
        <button
          key={item.id}
          onClick={() => handleSelect(item.id)}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
            active
              ? 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-white font-medium'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Icon
              size={15}
              strokeWidth={active ? 2.1 : 1.75}
              className={active ? 'text-zinc-900 dark:text-white' : 'text-zinc-400 dark:text-zinc-500'}
            />
            {item.label}
          </span>
          {item.id === 'anomalies' && pendingAnomalies > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 tabular">
              {pendingAnomalies}
            </span>
          )}
        </button>
      );
    });

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-40 h-screen w-[236px] bg-white dark:bg-[#111113] border-r border-zinc-200/85 dark:border-zinc-800/90 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-14 px-4 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between shrink-0">
          <button onClick={() => handleSelect('dashboard')} className="flex items-center gap-2.5">
            <BrandMark className="w-6 h-6" />
            <span className="font-semibold text-[14px] tracking-tight text-zinc-900 dark:text-white">
              FinSight
            </span>
          </button>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          <div className="space-y-0.5">{renderGroup(MAIN_NAV)}</div>

          <div className="space-y-1">
            <p className="px-2.5 text-[10px] font-medium uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
              Tools
            </p>
            <div className="space-y-0.5">{renderGroup(TOOLS_NAV)}</div>
          </div>
        </nav>

        {/* Quiet status footer */}
        <div className="px-4 py-3 border-t border-zinc-100 dark:border-zinc-800/80 text-[11px] text-zinc-500 dark:text-zinc-400 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health?.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {health?.status === 'ok' ? 'Connected' : 'Offline'}
            </span>
            <span className="font-mono text-[10px] uppercase text-zinc-400">
              {health?.database_dialect || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>Assistant</span>
            <span className="truncate max-w-[115px] font-mono">
              {health?.llm_configured ? health.llm_model : 'local'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
