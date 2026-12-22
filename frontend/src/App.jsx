import React, { useCallback, useEffect, useState } from 'react';
import { Bell, LogOut, Menu, Moon, RefreshCw, Sun, ShieldAlert } from 'lucide-react';
import { api, getApiError, setUnauthorizedHandler, TOKEN_KEY, USER_KEY } from './api/client';
import { formatCurrency, getInitials } from './utils/format';

import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import OverviewDashboard from './components/OverviewDashboard';
import Transactions from './components/Transactions';
import Analytics from './components/Analytics';
import Budgets from './components/Budgets';
import AnomaliesList from './components/AnomaliesList';
import AskAI from './components/AskAI';
import UploadCSV from './components/UploadCSV';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('finsight_theme') === 'dark');
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [health, setHealth] = useState(null);
  const [timeframe, setTimeframe] = useState('12m');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [txMeta, setTxMeta] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [budgetMonth, setBudgetMonth] = useState('');
  const [budgets, setBudgets] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState(null);

  const triggerToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('finsight_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('finsight_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setAnalyticsData(null);
    setRecentTransactions([]);
    setAnomalies([]);
    setBudgets(null);
    setActiveTab('dashboard');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleLogout);
  }, [handleLogout]);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await api.get('/api/health');
      setHealth(res.data);
    } catch {
      setHealth({ status: 'offline', database_dialect: 'unknown', faiss_status: 'not_indexed', llm_configured: false });
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const fetchWorkspace = useCallback(
    async (opts = {}) => {
      if (!token) return;
      const tf = opts.timeframe ?? timeframe;
      const bm = opts.budgetMonth ?? budgetMonth;
      setLoadingData(true);
      try {
        const [healthRes, analyticsRes, txRes, metaRes, anomRes, budgetRes] = await Promise.all([
          api.get('/api/health'),
          api.get('/api/analytics', { params: { timeframe: tf } }),
          api.get('/api/transactions', { params: { page: 1, page_size: 8 } }),
          api.get('/api/transactions/meta'),
          api.get('/api/anomalies'),
          api.get('/api/budgets', { params: bm ? { month: bm } : {} }),
        ]);
        setHealth(healthRes.data);
        setAnalyticsData(analyticsRes.data);
        setRecentTransactions(txRes.data.items || []);
        setTxMeta(metaRes.data);
        setAnomalies(anomRes.data || []);
        setBudgets(budgetRes.data);
        if (!bm && budgetRes.data?.month) {
          setBudgetMonth(budgetRes.data.month);
        }
      } catch (err) {
        if (err?.response?.status !== 401) {
          triggerToast(getApiError(err, 'Failed to sync workspace data.'), 'error');
        }
      } finally {
        setLoadingData(false);
      }
    },
    [token, timeframe, budgetMonth, triggerToast]
  );

  useEffect(() => {
    if (token) {
      fetchWorkspace();
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTimeframeChange = async (tf) => {
    setTimeframe(tf);
    if (!token) return;
    try {
      const res = await api.get('/api/analytics', { params: { timeframe: tf } });
      setAnalyticsData(res.data);
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to update timeframe.'), 'error');
    }
  };

  const handleBudgetMonthChange = async (month) => {
    setBudgetMonth(month);
    if (!token) return;
    try {
      const res = await api.get('/api/budgets', { params: { month } });
      setBudgets(res.data);
    } catch (err) {
      triggerToast(getApiError(err, 'Failed to load month budgets.'), 'error');
    }
  };

  const handleAuthSuccess = (authData) => {
    localStorage.setItem(TOKEN_KEY, authData.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(authData.user));
    setToken(authData.access_token);
    setUser(authData.user);
    setActiveTab('dashboard');
    triggerToast(`Welcome, ${authData.user.full_name}!`);
  };

  const pendingAnomalies = anomalies.filter((a) => (a.anomaly_status || 'pending') === 'pending');

  if (!token || !user) {
    return (
      <AuthScreen
        onAuthSuccess={handleAuthSuccess}
        health={health}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <OverviewDashboard
            data={analyticsData}
            recentTransactions={recentTransactions}
            budgets={budgets}
            timeframe={timeframe}
            setTimeframe={handleTimeframeChange}
            setActiveTab={setActiveTab}
            loading={loadingData}
          />
        );
      case 'transactions':
        return <Transactions meta={txMeta} onDataChanged={() => fetchWorkspace()} triggerToast={triggerToast} />;
      case 'analytics':
        return <Analytics data={analyticsData} timeframe={timeframe} setTimeframe={handleTimeframeChange} />;
      case 'budgets':
        return (
          <Budgets
            summary={budgets}
            selectedMonth={budgetMonth}
            onMonthChange={handleBudgetMonthChange}
            onChanged={() => fetchWorkspace({ budgetMonth })}
            triggerToast={triggerToast}
          />
        );
      case 'anomalies':
        return <AnomaliesList anomalies={anomalies} onReviewed={() => fetchWorkspace()} triggerToast={triggerToast} />;
      case 'chat':
        return <AskAI health={health} triggerToast={triggerToast} />;
      case 'upload':
        return (
          <UploadCSV
            onUploadSuccess={() => {
              fetchWorkspace();
              setActiveTab('dashboard');
            }}
            triggerToast={triggerToast}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-fadeIn">
          <div
            className={`px-4 py-3 rounded-xl shadow-elevated border text-xs font-semibold flex items-center gap-2.5 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${toast.type === 'error' ? 'bg-rose-200' : 'bg-emerald-400'}`} />
            {toast.message}
          </div>
        </div>
      )}

      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        health={health}
        pendingAnomalies={pendingAnomalies.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-slate-400 font-medium">Workspace</span>
              {user.is_demo && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300">
                  Demo Mode
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => fetchWorkspace()}
              disabled={loadingData}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
              title="Sync workspace"
            >
              <RefreshCw size={16} className={loadingData ? 'animate-spin' : ''} />
            </button>

            <button
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
              title="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Real Alerts Popover */}
            <div className="relative">
              <button
                onClick={() => setAlertsOpen((o) => !o)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition relative"
                title="Pending anomalies"
              >
                <Bell size={16} />
                {pendingAnomalies.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {pendingAnomalies.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 surface-card shadow-elevated overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Pending Anomalies ({pendingAnomalies.length})
                    </span>
                    <button
                      onClick={() => {
                        setAlertsOpen(false);
                        setActiveTab('anomalies');
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Review all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {pendingAnomalies.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">No pending anomalies. You are all caught up!</p>
                    ) : (
                      pendingAnomalies.slice(0, 5).map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setAlertsOpen(false);
                            setActiveTab('anomalies');
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition flex items-start gap-2.5"
                        >
                          <ShieldAlert size={15} className="text-rose-500 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {a.merchant} · {formatCurrency(a.amount)}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{a.anomaly_reason || a.date}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="h-6 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(user.full_name)}
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">{user.full_name}</p>
                <p className="text-[10px] text-slate-400 truncate max-w-[140px]">{user.email}</p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                title="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {renderView()}
        </main>
      </div>
    </div>
  );
}
