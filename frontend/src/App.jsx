import React, { useCallback, useEffect, useState } from 'react';
import { Bell, LogOut, Menu, Moon, RefreshCw, Search, Sun, AlertCircle } from 'lucide-react';
import { api, getApiError, setUnauthorizedHandler, TOKEN_KEY, USER_KEY } from './api/client';
import { formatCurrency, getInitials } from './utils/format';

import AuthScreen from './components/AuthScreen';
import LandingPage from './components/LandingPage';
import Sidebar from './components/Sidebar';
import OverviewDashboard from './components/OverviewDashboard';
import Transactions from './components/Transactions';
import Analytics from './components/Analytics';
import Budgets from './components/Budgets';
import AnomaliesList from './components/AnomaliesList';
import AskAI from './components/AskAI';
import UploadCSV from './components/UploadCSV';

const VIEW_LABELS = {
  dashboard: 'Overview',
  transactions: 'Transactions',
  analytics: 'Analytics',
  budgets: 'Budgets',
  anomalies: 'Review Queue',
  chat: 'Assistant',
  upload: 'Import CSV',
};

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
  const [unauthView, setUnauthView] = useState('landing'); // 'landing' | 'login' | 'register'
  const [demoLoading, setDemoLoading] = useState(false);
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
    const t = setTimeout(() => setToast(null), 3500);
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
          api.get('/api/transactions', { params: { page: 1, page_size: 7 } }),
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
    triggerToast(`Signed in as ${authData.user.full_name}`);
  };

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    try {
      const res = await api.post('/api/auth/demo');
      handleAuthSuccess(res.data);
    } catch (err) {
      triggerToast(getApiError(err, 'Unable to open demo workspace.'), 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  const pendingAnomalies = anomalies.filter((a) => (a.anomaly_status || 'pending') === 'pending');

  const toastBanner = toast && (
    <div className="fixed bottom-5 right-5 z-50 animate-fadeIn">
      <div
        className={`px-3.5 py-2.5 rounded-lg border text-[12px] font-medium shadow-lg flex items-center gap-2 ${
          toast.type === 'error'
            ? 'bg-rose-600 text-white border-rose-500'
            : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-800 dark:border-zinc-200'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${toast.type === 'error' ? 'bg-rose-200' : 'bg-emerald-400'}`} />
        {toast.message}
      </div>
    </div>
  );

  if (!token || !user) {
    if (unauthView === 'landing') {
      return (
        <>
          {toastBanner}
          <LandingPage
            health={health}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onOpenAuth={(mode) => setUnauthView(mode)}
            onDemoLogin={handleDemoLogin}
            demoLoading={demoLoading}
          />
        </>
      );
    }
    return (
      <>
        {toastBanner}
        <AuthScreen
          key={unauthView}
          initialMode={unauthView}
          onBack={() => setUnauthView('landing')}
          onAuthSuccess={handleAuthSuccess}
          health={health}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
        />
      </>
    );
  }

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <OverviewDashboard
            user={user}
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
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0A0A0B] text-zinc-900 dark:text-zinc-100">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-fadeIn">
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-[12px] font-medium shadow-lg flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-800 dark:border-zinc-200'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${toast.type === 'error' ? 'bg-rose-200' : 'bg-emerald-400'}`} />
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

      <div className="lg:pl-[236px] flex flex-col min-h-screen">
        {/* Clean flat header */}
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-7 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFA]/85 dark:bg-[#0A0A0B]/85 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                {VIEW_LABELS[activeTab]}
              </span>
              {user.is_demo && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                  Demo
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab !== 'chat' && (
              <button
                onClick={() => setActiveTab('chat')}
                className="hidden md:flex items-center gap-2 w-56 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[12px] text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700 transition mr-1"
              >
                <Search size={13} />
                <span className="truncate">Ask about spending...</span>
              </button>
            )}

            <button
              onClick={() => fetchWorkspace()}
              disabled={loadingData}
              className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
              title="Refresh data"
            >
              <RefreshCw size={15} className={loadingData ? 'animate-spin' : ''} />
            </button>

            <button
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
              title="Toggle theme"
            >
              {darkMode ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="relative">
              <button
                onClick={() => setAlertsOpen((o) => !o)}
                className="p-2 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition relative"
                title="Pending reviews"
              >
                <Bell size={15} />
                {pendingAnomalies.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-1.5 w-80 surface-card shadow-lg overflow-hidden z-50">
                  <div className="px-3.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                      Needs review ({pendingAnomalies.length})
                    </span>
                    <button
                      onClick={() => {
                        setAlertsOpen(false);
                        setActiveTab('anomalies');
                      }}
                      className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
                    {pendingAnomalies.length === 0 ? (
                      <p className="p-4 text-[12px] text-zinc-400 text-center">No flagged items.</p>
                    ) : (
                      pendingAnomalies.slice(0, 5).map((a) => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setAlertsOpen(false);
                            setActiveTab('anomalies');
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition flex items-start gap-2.5"
                        >
                          <AlertCircle size={14} className="text-rose-500 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {a.merchant} · {formatCurrency(a.amount)}
                            </p>
                            <p className="text-[11px] text-zinc-400 truncate">{a.anomaly_reason || a.date}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-1 hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold flex items-center justify-center shrink-0">
                {getInitials(user.full_name)}
              </span>
              <span className="hidden xl:inline text-[12px] font-medium text-zinc-700 dark:text-zinc-300">
                {user.full_name}
              </span>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                title="Sign out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-7 py-6 max-w-[1280px] w-full mx-auto">
          {renderView()}
        </main>
      </div>
    </div>
  );
}
