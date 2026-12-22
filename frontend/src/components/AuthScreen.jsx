import React, { useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Activity,
  ArrowRight,
  Lock,
  Mail,
  User,
  Moon,
  Sun,
  Loader2,
} from 'lucide-react';
import { api, getApiError } from '../api/client';

export default function AuthScreen({ onAuthSuccess, health, darkMode, onToggleTheme }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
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
      setError(getApiError(err, 'Unable to start demo workspace. Check backend server.'));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 transition-colors">
      {/* Left Brand / Architecture Showcase */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-slate-900 text-white p-12 flex-col justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(79,70,229,0.35),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(16,185,129,0.18),_transparent_55%)]" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <TrendingUp size={20} />
          </div>
          <div>
            <span className="font-display font-bold text-xl tracking-tight">FinSight AI</span>
            <p className="text-[11px] text-slate-400 uppercase tracking-widest">Financial Intelligence Platform</p>
          </div>
        </div>

        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
              <Sparkles size={13} />
              Production-Grade Multi-Tenant Architecture
            </span>
            <h1 className="text-4xl font-display font-extrabold leading-tight tracking-tight">
              Turn raw bank ledgers into{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-emerald-400">
                actionable intelligence.
              </span>
            </h1>
            <p className="text-slate-300 text-base leading-relaxed">
              Full-stack financial analytics combining Isolation Forest anomaly detection, automated recurring
              charge discovery, category budgeting, and Hybrid SQL + FAISS RAG analysis.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {[
              {
                icon: Activity,
                title: 'Unsupervised ML Anomaly Review',
                desc: 'Per-user Isolation Forest scoring with statistical explanations and confirm/dismiss workflows.',
              },
              {
                icon: Sparkles,
                title: 'Hybrid SQL + Vector RAG Copilot',
                desc: 'Deterministic Python aggregations eliminate LLM math hallucinations while citing FAISS sources.',
              },
              {
                icon: ShieldCheck,
                title: 'Isolated Multi-Tenant Security',
                desc: 'Salted PBKDF2 passwords, HS256 JWT sessions, strict per-user scoping, and formula-safe CSV exports.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm"
                >
                  <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-300 shrink-0">
                    <Icon size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                health?.status === 'ok' ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>
              API {health?.status === 'ok' ? 'Online' : 'Checking...'} ·{' '}
              {health?.database_dialect ? health.database_dialect.toUpperCase() : 'DB'} ·{' '}
              {health?.llm_configured ? `LLM (${health.llm_model})` : 'Local Hybrid AI'}
            </span>
          </div>
          <span>v{health?.version || '2.0.0'}</span>
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative">
        <button
          onClick={onToggleTheme}
          className="absolute top-6 right-6 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 transition"
          title="Toggle theme"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="w-full max-w-md space-y-6 animate-fadeIn">
          {/* Mobile brand */}
          <div className="flex items-center gap-3 lg:hidden mb-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <TrendingUp size={18} />
            </div>
            <span className="font-display font-bold text-xl">FinSight AI</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-display font-extrabold text-slate-900 dark:text-white">
              {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login'
                ? 'Sign in to access your financial ledger, budgets, and AI copilot.'
                : 'Start with a private, isolated financial intelligence workspace.'}
            </p>
          </div>

          {/* 1-Click Recruiter Demo Card */}
          <div className="surface-card p-4 bg-gradient-to-br from-indigo-50/80 to-white dark:from-indigo-950/40 dark:to-slate-900 border-indigo-200/70 dark:border-indigo-900/60">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Recruiter & Reviewer Access
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Explore instantly with 1,000+ realistic transactions, detected subscriptions, budgets, and ML anomalies.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={demoLoading}
                className="btn-primary shrink-0 text-xs px-3.5 py-2"
              >
                {demoLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>Try Live Demo</span>
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3 text-xs text-slate-400 uppercase tracking-wider">or use email</span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="surface-card p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-xl text-xs font-medium bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="input-field pl-10"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                  className="input-field pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
              className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {mode === 'login' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

