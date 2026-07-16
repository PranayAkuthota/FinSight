import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, Bell, Github, HelpCircle } from 'lucide-react';

// Components
import Sidebar from './components/Sidebar';
import OverviewDashboard from './components/OverviewDashboard';
import UploadCSV from './components/UploadCSV';
import AskAI from './components/AskAI';
import Analytics from './components/Analytics';
import AnomaliesList from './components/AnomaliesList';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  
  // Pagination & Filtering inside Analytics
  const [page, setPage] = useState(1);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMerchant, setFilterMerchant] = useState('');
  
  // Toast notifications state
  const [toast, setToast] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const fetchData = async () => {
    try {
      // 1. Fetch Health Status
      const healthRes = await axios.get('/api/health');
      setHealth(healthRes.data);
      
      // 2. Fetch Analytics
      const analyticsRes = await axios.get('/api/analytics');
      setAnalyticsData(analyticsRes.data);
      
      // 3. Fetch Transactions
      const txRes = await axios.get(`/api/transactions?page=${page}&page_size=50&category=${filterCategory}&merchant=${filterMerchant}`);
      setTransactions(txRes.data);
      
      // 4. Fetch Anomalies
      const anomaliesRes = await axios.get('/api/anomalies');
      setAnomalies(anomaliesRes.data);
    } catch (err) {
      console.error("Failed to sync app data:", err);
      triggerToast("Error syncing server state. Ensure backend is running.", "error");
    }
  };

  // Fetch data on mount
  useEffect(() => {
    fetchData();
  }, []);

  // Re-fetch transactions on filter or page change
  useEffect(() => {
    const fetchFilteredTransactions = async () => {
      try {
        const txRes = await axios.get(`/api/transactions?page=${page}&page_size=50&category=${filterCategory}&merchant=${filterMerchant}`);
        setTransactions(txRes.data);
      } catch (err) {
        console.error("Filter query failed:", err);
      }
    };
    fetchFilteredTransactions();
  }, [page, filterCategory, filterMerchant]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
    triggerToast("Data ledger synced successfully.", "success");
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <OverviewDashboard 
            data={analyticsData} 
            transactions={transactions} 
            setActiveTab={setActiveTab} 
          />
        );
      case 'upload':
        return (
          <UploadCSV 
            onUploadSuccess={handleRefresh} 
            triggerToast={triggerToast} 
          />
        );
      case 'chat':
        return (
          <AskAI 
            triggerToast={triggerToast} 
          />
        );
      case 'analytics':
        return (
          <Analytics 
            data={analyticsData} 
            transactions={transactions}
            page={page}
            setPage={setPage}
            filterCategory={filterCategory}
            setFilterCategory={setFilterCategory}
            filterMerchant={filterMerchant}
            setFilterMerchant={setFilterMerchant}
          />
        );
      case 'anomalies':
        return (
          <AnomaliesList 
            anomalies={anomalies} 
          />
        );
      default:
        return <div className="text-white">View not found.</div>;
    }
  };

  return (
    <div className="flex min-h-screen bg-darkBg text-gray-100 font-sans">
      {/* Toast Banner Alert */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 animate-slideIn">
          <div className={`px-5 py-4 rounded-xl shadow-2xl border text-sm font-semibold flex items-center gap-3 glass-card ${
            toast.type === 'error' 
              ? 'border-red-500/30 text-red-400 bg-red-950/20' 
              : 'border-emerald-500/30 text-emerald-400 bg-emerald-950/20'
          }`}>
            <span className={`w-2.5 h-2.5 rounded-full ${toast.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Navigation Sidebar */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        health={{
          ...(health || {}),
          anomalies_count: anomalies.length
        }} 
      />

      {/* Main Body Panel Container */}
      <div className="flex-1 pl-64 flex flex-col h-screen overflow-hidden">
        
        {/* Top Header Actions Bar */}
        <header className="h-20 border-b border-darkBorder flex items-center justify-between px-8 shrink-0 bg-darkBg/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">Security Clearance:</span>
            <span className="px-2.5 py-0.5 text-[11px] font-bold rounded bg-gray-800 border border-darkBorder text-gray-300">Level-A</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Sync Database Button */}
            <button 
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2.5 rounded-xl bg-darkCard border border-darkBorder text-gray-400 hover:text-white hover:border-gray-700 transition disabled:opacity-45"
              title="Refresh ledger state"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>

            {/* Notification alert placeholder */}
            <button className="p-2.5 rounded-xl bg-darkCard border border-darkBorder text-gray-400 hover:text-white transition relative">
              <Bell size={16} />
              {anomalies.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500"></span>
              )}
            </button>

            <span className="h-6 w-px bg-darkBorder"></span>

            {/* Resume GitHub link profile details */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-white text-sm shadow-md">
                SA
              </div>
              <div className="hidden md:block">
                <p className="text-xs font-bold text-gray-200">System Admin</p>
                <p className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider">Reviewer Mode</p>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable View Area */}
        <main className="flex-1 overflow-y-auto p-8 bg-gradient-to-b from-slate-100 to-darkBg">
          <div className="max-w-7xl mx-auto pb-12">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
}
