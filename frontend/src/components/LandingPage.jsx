import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ShieldAlert,
  MessageSquareText,
  Upload,
  CheckCircle2,
  Moon,
  Sun,
  Play,
  Loader2,
  Github,
  ExternalLink,
  ArrowUpRight,
} from 'lucide-react';
import { BrandMark, MerchantAvatar } from './BrandMark';

const PREVIEW_BARS = [38, 52, 46, 68, 58, 76, 70, 84, 74, 92, 81, 96];

export default function LandingPage({
  health,
  darkMode,
  onToggleTheme,
  onOpenAuth,
  onDemoLogin,
  demoLoading,
}) {
  const [previewTab, setPreviewTab] = useState('overview');

  const apiBase = import.meta.env.VITE_API_URL || '';
  const docsUrl = apiBase ? `${apiBase}/docs` : '/docs';

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0A0A0B] text-zinc-900 dark:text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/75 dark:border-zinc-800/80 bg-[#FAFAFA]/85 dark:bg-[#0A0A0B]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-14 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <a href="#top" className="flex items-center gap-2.5">
              <BrandMark className="w-6 h-6" />
              <span className="font-semibold text-[14px] tracking-tight">FinSight</span>
            </a>
            <nav className="hidden md:flex items-center gap-5 text-[13px] text-zinc-500 dark:text-zinc-400">
              <a href="#features" className="hover:text-zinc-900 dark:hover:text-white transition">
                Features
              </a>
              <a href="#workflow" className="hover:text-zinc-900 dark:hover:text-white transition">
                How it works
              </a>
              <a href="#stack" className="hover:text-zinc-900 dark:hover:text-white transition">
                Stack
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              onClick={() => onOpenAuth('login')}
              className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/50 dark:hover:bg-zinc-800 transition"
            >
              Sign in
            </button>
            <button onClick={onDemoLogin} disabled={demoLoading} className="btn-primary py-1.5 px-3 text-[12px]">
              {demoLoading ? <Loader2 size={13} className="animate-spin" /> : <Play size={11} fill="currentColor" />}
              <span className="hidden sm:inline">Live demo</span>
              <span className="sm:hidden">Demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="max-w-6xl mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-16 sm:pb-20">
        <div className="max-w-3xl mx-auto text-center space-y-6 animate-fadeIn">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                health?.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {health?.status === 'ok'
              ? `Live · ${health.database_dialect?.toUpperCase()} · ${health.llm_configured ? health.llm_model : 'Hybrid Engine'}`
              : `Connecting to backend · v${health?.version || '2.0.0'}`}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-semibold leading-[1.06] tracking-[-0.035em] text-zinc-900 dark:text-white">
            Financial clarity for every transaction ledger.
          </h1>

          <p className="text-[15px] sm:text-[17px] text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-2xl mx-auto">
            Upload bank statements to track cash flow, uncover recurring bills, manage monthly budgets,
            flag unusual charges with Isolation Forest, and query your numbers in plain English.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button onClick={onDemoLogin} disabled={demoLoading} className="btn-primary px-5 py-2.5 text-[14px]">
              {demoLoading ? <Loader2 size={15} className="animate-spin" /> : <Play size={13} fill="currentColor" />}
              Explore live demo
            </button>
            <button onClick={() => onOpenAuth('register')} className="btn-secondary px-5 py-2.5 text-[14px]">
              Create free account
              <ArrowRight size={14} />
            </button>
          </div>
          <p className="text-[12px] text-zinc-400">
            No signup needed for the demo workspace — preloaded with 1,000+ realistic transactions.
          </p>
        </div>

        {/* Interactive Product Preview */}
        <div className="mt-14 sm:mt-16 max-w-4xl mx-auto">
          <div className="surface-card overflow-hidden shadow-[0_24px_64px_-24px_rgba(0,0,0,0.14)] dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.65)]">
            {/* Window bar */}
            <div className="px-4 py-2.5 border-b border-zinc-200/75 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>

              <div className="inline-flex items-center p-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-800">
                {[
                  { id: 'overview', label: 'Overview' },
                  { id: 'anomalies', label: 'Review Queue' },
                  { id: 'assistant', label: 'Assistant' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setPreviewTab(tab.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                      previewTab === tab.id
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="hidden sm:inline text-[10px] font-mono text-zinc-400">
                finsight-f.vercel.app
              </span>
            </div>

            {/* Tab bodies */}
            <div className="p-5 sm:p-6 min-h-[290px] bg-white dark:bg-[#111113]">
              {previewTab === 'overview' && (
                <div className="space-y-5 animate-fadeIn">
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100 dark:divide-zinc-800 border border-zinc-100 dark:border-zinc-800 rounded-lg">
                    {[
                      { label: 'Net cash flow', val: '+$4,280', sub: '14.2% savings', tone: 'text-zinc-900 dark:text-white' },
                      { label: 'Total inflow', val: '$8,400', sub: 'Biweekly payroll', tone: 'text-emerald-600 dark:text-emerald-400' },
                      { label: 'Recurring / mo', val: '$743', sub: '5 bills detected', tone: 'text-zinc-900 dark:text-white' },
                      { label: 'Needs review', val: '3', sub: 'Isolation Forest', tone: 'text-rose-600 dark:text-rose-400' },
                    ].map((kpi) => (
                      <div key={kpi.label} className="p-3.5">
                        <p className="text-[11px] text-zinc-400">{kpi.label}</p>
                        <p className={`text-lg font-semibold font-mono tabular mt-0.5 ${kpi.tone}`}>{kpi.val}</p>
                        <p className="text-[10px] text-zinc-400 mt-0.5">{kpi.sub}</p>
                      </div>
                    ))}
                  </div>

                  <div className="h-32 flex items-end gap-1.5 px-1">
                    {PREVIEW_BARS.map((h, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-t-sm transition-all ${
                          i === PREVIEW_BARS.length - 1
                            ? 'bg-emerald-500'
                            : i === 9
                              ? 'bg-zinc-900 dark:bg-zinc-300'
                              : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
                    {[
                      { name: 'FinSight Corp', meta: 'Payroll', amt: '+$4,200.00', pos: true },
                      { name: 'Apex Properties', meta: 'Rent', amt: '-$1,850.00' },
                      { name: 'Comcast', meta: 'Recurring · Utilities', amt: '-$84.50' },
                    ].map((tx) => (
                      <div
                        key={tx.name}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MerchantAvatar name={tx.name} />
                          <div className="min-w-0">
                            <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{tx.name}</p>
                            <p className="text-[10px] text-zinc-400 truncate">{tx.meta}</p>
                          </div>
                        </div>
                        <span
                          className={`font-mono tabular text-[11px] font-medium shrink-0 ${
                            tx.pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {tx.amt}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {previewTab === 'anomalies' && (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 animate-fadeIn">
                  {[
                    {
                      merchant: 'Rolex Boutique',
                      score: '0.96',
                      reason: '$9,450.00 is 118.1x the Shopping median ($80.00).',
                      amt: '-$9,450.00',
                      sev: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300',
                    },
                    {
                      merchant: 'Apple Store',
                      score: '0.84',
                      reason: '2 charges at Apple Store on the same day (velocity spike).',
                      amt: '-$1,299.00',
                      sev: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300',
                    },
                    {
                      merchant: 'Netflix',
                      score: '0.67',
                      reason: '$799.00 is 49.9x the Subscriptions median ($16.00).',
                      amt: '-$799.00',
                      sev: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
                    },
                  ].map((item) => (
                    <div key={`${item.merchant}-${item.amt}`} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <MerchantAvatar name={item.merchant} size="md" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[13px] text-zinc-900 dark:text-white">{item.merchant}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${item.sev}`}>
                              score {item.score}
                            </span>
                          </div>
                          <p className="text-[12px] text-zinc-500 dark:text-zinc-400 mt-0.5">{item.reason}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
                        <span className="font-mono text-[13px] font-semibold tabular mr-1">{item.amt}</span>
                        <span className="px-2 py-1 rounded text-[11px] font-medium bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                          Flag
                        </span>
                        <span className="px-2 py-1 rounded text-[11px] font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-500">
                          Dismiss
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {previewTab === 'assistant' && (
                <div className="space-y-4 max-w-2xl mx-auto py-3 animate-fadeIn">
                  <div className="flex justify-end">
                    <div className="px-3.5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[13px] font-medium">
                      Am I over budget anywhere this month?
                    </div>
                  </div>
                  <div className="surface-subtle p-4 space-y-2.5 text-[13px] text-zinc-700 dark:text-zinc-200">
                    <p>
                      You are over limit in <strong className="text-zinc-900 dark:text-white">Shopping</strong> and on track in all other categories for December:
                    </p>
                    <ul className="space-y-1 text-[12px] font-mono tabular text-zinc-600 dark:text-zinc-300">
                      <li>• Shopping: <span className="text-rose-600 dark:text-rose-400 font-semibold">$1,299 / $650</span> (200% — Over)</li>
                      <li>• Groceries: $612 / $900 (68% — On track)</li>
                      <li>• Utilities: $203 / $350 (58% — On track)</li>
                    </ul>
                    <p className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-200/70 dark:border-zinc-800">
                      Grounded via exact SQL aggregations · 10 referenced transactions
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#111113]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 space-y-12">
          <div className="max-w-xl space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">Capabilities</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-white">
              Built like a real finance tool, not a demo chart.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-zinc-200/80 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-800 rounded-xl overflow-hidden">
            {[
              {
                icon: BarChart3,
                title: 'Ledger, budgets & recurring bills',
                desc: 'Full CRUD with server-side search, sorting, date filters, formula-safe CSV export, category spending limits, and automatic subscription discovery.',
              },
              {
                icon: ShieldAlert,
                title: 'Explainable anomaly review',
                desc: 'Per-user Isolation Forest flags velocity spikes and statistical outliers with plain-English reasons and persistent Flag / Dismiss workflows.',
              },
              {
                icon: MessageSquareText,
                title: 'Grounded Q&A assistant',
                desc: 'Hybrid SQL aggregations plus FAISS semantic retrieval eliminate hallucinated math and cite exact transactions behind every answer.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="bg-white dark:bg-[#111113] p-7 space-y-3">
                  <Icon size={18} className="text-zinc-500 dark:text-zinc-400" strokeWidth={1.75} />
                  <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">{feat.title}</h3>
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="workflow" className="border-t border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 space-y-12">
          <div className="max-w-xl space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">How it works</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-white">
              From raw CSV to clear decisions in seconds.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                icon: Upload,
                title: 'Import statements',
                desc: 'Drop a bank CSV with live row preview, schema checks, and automatic duplicate detection.',
              },
              {
                step: '02',
                icon: ShieldAlert,
                title: 'Score & organize',
                desc: 'Transactions are indexed into your isolated PostgreSQL ledger, checked against budgets, and scored for anomalies.',
              },
              {
                step: '03',
                icon: CheckCircle2,
                title: 'Review & ask',
                desc: 'Confirm or dismiss flagged charges and ask the Gemini-powered assistant anything about your cash flow.',
              },
            ].map((s) => (
              <div key={s.step} className="space-y-3">
                <span className="font-mono text-[12px] text-zinc-400">{s.step}</span>
                <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-white">{s.title}</h3>
                <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture / Tech stack */}
      <section id="stack" className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#111113]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
            Production architecture
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-mono text-zinc-600 dark:text-zinc-300">
            {['React 18', 'Vite', 'FastAPI', 'PostgreSQL', 'scikit-learn', 'FAISS', 'Gemini 2.5 Flash', 'Docker'].map(
              (tech) => (
                <span key={tech}>{tech}</span>
              )
            )}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <footer className="border-t border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BrandMark className="w-5 h-5" />
              <span className="font-semibold text-[14px]">FinSight</span>
            </div>
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
              Multi-tenant financial analytics & anomaly detection platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[12px] text-zinc-500 dark:text-zinc-400">
            <a
              href="https://github.com/PranayAkuthota/FinSight"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white transition"
            >
              <Github size={14} /> GitHub
            </a>
            <a
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white transition"
            >
              <ExternalLink size={14} /> API Docs
            </a>
            <button onClick={() => onOpenAuth('login')} className="hover:text-zinc-900 dark:hover:text-white transition inline-flex items-center gap-1">
              Sign in <ArrowUpRight size={13} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
