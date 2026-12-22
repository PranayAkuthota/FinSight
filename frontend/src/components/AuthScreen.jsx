import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Moon, Sun, Play } from 'lucide-react';
import { api, getApiError } from '../api/client';
import { BrandMark } from './BrandMark';

const PREVIEW_BARS = [42, 58, 48, 71, 64, 82, 74, 89, 77, 94];

export default function AuthScreen({ onAuthSuccess, health, darkMode, onToggleTheme, initialMode = 'login', onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload = mode === 'register' ? { full_name: fullName, email, password } : { email, password };
      const res = await api.post(endpoint, payload);
      onAuthSuccess(res.data);
    } catch (err) {
      setError(getApiError(err, 'Authentication failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setDemoLoading(true);
    try {
      const res = await api.post('/api/auth/demo');
      onAuthSuccess(res.data);
    } catch (err) {
      setError(getApiError(err, 'Unable to open demo workspace. Check that the API is running.'));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#FAFAFA] dark:bg-[#0A0A0B] text-zinc-900 dark:text-zinc-100">
      {/* Left: Auth Form */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                aria-label="Back to home"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <button onClick={onBack} className="flex items-center gap-2.5">
              <BrandMark className="w-7 h-7" />
              <span className="font-semibold text-[15px] tracking-tight">FinSight</span>
            </button>
          </div>
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            aria-label="Toggle color theme"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        <div className="w-full max-w-[380px] mx-auto my-12 space-y-6 animate-fadeIn">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-900 dark:text-white">
              {mode === 'login' ? 'Sign in to FinSight' : 'Create your account'}
            </h1>
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              {mode === 'login'
                ? 'Manage your ledger, monthly budgets, and flagged charges.'
                : 'Start with a private workspace for your financial statements.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={demoLoading}
            className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition text-left group"
          >
            <div>
              <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                Explore sample workspace
              </p>
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                Preloaded with 1,000+ transactions & budgets
              </p>
            </div>
            <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 group-hover:bg-zinc-900 group-hover:text-white dark:group-hover:bg-zinc-100 dark:group-hover:text-zinc-950 transition shrink-0">
              {demoLoading ? <Loader2 size={13} className="animate-spin" /> : <Play size={12} fill="currentColor" />}
            </span>
          </button>

          <div className="flex items-center gap-3 text-[11px] text-zinc-400 uppercase tracking-wider">
            <span className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
            or
            <span className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="p-2.5 rounded-lg text-[12px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-zinc-700 dark:text-zinc-300">Full name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="input-field"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-zinc-700 dark:text-zinc-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="input-field"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-zinc-700 dark:text-zinc-300">Password</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
                className="input-field"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-1">
              {submitting ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Continue' : 'Create account'}</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            {mode === 'login' ? 'New to FinSight?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="font-medium text-zinc-900 dark:text-zinc-100 underline underline-offset-4 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
            >
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                health?.status === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {health?.status === 'ok' ? 'API operational' : 'Connecting to API'}
            {health?.database_dialect ? ` · ${health.database_dialect}` : ''}
          </span>
          <span className="font-mono">v{health?.version || '2.0.0'}</span>
        </div>
      </div>

      {/* Right: Quiet Product Preview */}
      <div className="hidden lg:flex lg:col-span-6 border-l border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-100/70 dark:bg-zinc-950 items-center justify-center p-14 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.4] dark:opacity-[0.18]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgb(113 113 122 / 0.35) 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10 w-full max-w-[460px] space-y-5">
          {/* Miniature live ledger window */}
          <div className="surface-card overflow-hidden shadow-[0_20px_50px_-20px_rgba(0,0,0,0.12)] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]">
            <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
              <span className="text-[10px] font-mono text-zinc-400">overview · dec 2026</span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 divide-x divide-zinc-100 dark:divide-zinc-800">
                <div className="pr-4">
                  <p className="text-[11px] text-zinc-400 font-medium">Monthly Inflow</p>
                  <p className="text-xl font-semibold font-mono tabular text-zinc-900 dark:text-white mt-0.5">
                    $8,420.00
                  </p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">+6.4% vs prior</p>
                </div>
                <div className="pl-4">
                  <p className="text-[11px] text-zinc-400 font-medium">Flagged Charges</p>
                  <p className="text-xl font-semibold font-mono tabular text-zinc-900 dark:text-white mt-0.5">3</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Pending review</p>
                </div>
              </div>

              <div className="h-24 flex items-end gap-1.5 pt-2">
                {PREVIEW_BARS.map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-sm ${
                      i === PREVIEW_BARS.length - 1
                        ? 'bg-emerald-500'
                        : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>

              <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 space-y-2.5 text-[12px]">
                {[
                  { name: 'FinSight Corp', tag: 'Payroll', amt: '+$4,150.00', pos: true },
                  { name: 'Apex Properties', tag: 'Rent', amt: '-$1,850.00', pos: false },
                  { name: 'Best Buy', tag: 'Flagged', amt: '-$8,200.00', warn: true },
                ].map((row) => (
                  <div key={row.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">{row.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          row.warn
                            ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {row.tag}
                      </span>
                    </div>
                    <span
                      className={`font-mono tabular font-medium ${
                        row.pos
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : row.warn
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {row.amt}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[12px] text-zinc-500 dark:text-zinc-400 leading-relaxed text-center px-4">
            Clear visibility across cash flow, recurring bills, monthly limits, and unusual spend — all in one isolated ledger.
          </p>
        </div>
      </div>
    </div>
  );
}
