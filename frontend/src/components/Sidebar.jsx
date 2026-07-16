import React from 'react';
import { 
  LayoutDashboard, 
  UploadCloud, 
  MessageSquare, 
  PieChart, 
  AlertTriangle, 
  Cpu,
  Activity
} from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, health }) {
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', name: 'Upload CSV', icon: UploadCloud },
    { id: 'chat', name: 'Ask AI (RAG)', icon: MessageSquare },
    { id: 'analytics', name: 'Analytics', icon: PieChart },
    { id: 'anomalies', name: 'Anomalies', icon: AlertTriangle, count: health?.db_anomalies || 0 },
  ];

  return (
    <aside className="w-64 glass-card border-r border-darkBorder flex flex-col h-screen fixed left-0 top-0 z-20">
      {/* Brand Header */}
      <div className="p-6 border-b border-darkBorder flex items-center gap-3">
        <div className="bg-blue-600 p-2 rounded-lg text-white shadow-lg shadow-blue-500/20">
          <Cpu size={22} className="animate-pulse" />
        </div>
        <div>
          <h1 className="font-bold text-lg leading-tight tracking-tight bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            FinSight AI
          </h1>
          <span className="text-xs text-gray-500 font-medium tracking-widest uppercase">Intel Platform</span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-4 py-6 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20 font-medium'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon size={18} className={isActive ? 'text-blue-400' : 'text-gray-400 group-hover:text-gray-300'} />
                <span>{item.name}</span>
              </div>
              {item.id === 'anomalies' && health?.anomalies_count > 0 && (
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-500/20 text-red-400 border border-red-500/25">
                  {health.anomalies_count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* System Status / Health Card */}
      <div className="p-4 border-t border-darkBorder">
        <div className="p-4 rounded-xl bg-darkBg/50 border border-darkBorder flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Services Health</span>
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${health?.status === 'ok' ? 'bg-emerald-500 animate-ping' : 'bg-red-500'}`}></span>
              <span className={`w-2 h-2 rounded-full absolute ${health?.status === 'ok' ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
              <span className="text-[10px] text-gray-400 capitalize">{health?.status || 'Offline'}</span>
            </div>
          </div>
          <div className="text-[11px] space-y-1 mt-1">
            <div className="flex justify-between">
              <span className="text-gray-500">DB Status:</span>
              <span className={health?.database === 'connected' ? 'text-gray-300' : 'text-red-400'}>{health?.database || 'disconnected'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">FAISS Index:</span>
              <span className={health?.faiss_status === 'indexed_and_ready' ? 'text-emerald-400' : 'text-amber-400'}>
                {health?.faiss_status === 'indexed_and_ready' ? 'Active' : 'Missing'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">RAG LLM:</span>
              <span className={health?.llm_configured ? 'text-purple-400' : 'text-amber-400'}>
                {health?.llm_configured ? 'API Connected' : 'Local Fallback'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
