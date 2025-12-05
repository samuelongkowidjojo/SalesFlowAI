import React from 'react';
import { BusinessMode } from '../types';

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  mode: BusinessMode;
  setMode: (mode: BusinessMode) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentView, setCurrentView, mode, setMode }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'fa-chart-pie' },
    { id: 'crm', label: 'CRM & Leads', icon: 'fa-users' },
    ...(mode === BusinessMode.DIGITAL 
      ? [{ id: 'funnel', label: 'Funnel Builder', icon: 'fa-magnet' }] 
      : []),
    ...(mode === BusinessMode.OFFLINE 
      ? [
          { id: 'pos', label: 'Point of Sales', icon: 'fa-cash-register' },
          { id: 'inventory', label: 'Inventory (Stok)', icon: 'fa-boxes-stacked' },
          { id: 'suppliers', label: 'Suppliers', icon: 'fa-truck-field' }
        ] 
      : []),
    { id: 'settings', label: 'Settings', icon: 'fa-cog' },
  ];

  return (
    <div className="w-64 bg-slate-900 text-white flex flex-col h-screen fixed left-0 top-0 shadow-xl z-50">
      <div className="p-6 border-b border-slate-700 flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
          <i className="fa-solid fa-robot text-white"></i>
        </div>
        <h1 className="text-xl font-bold tracking-tight">SalesFlow AI</h1>
      </div>

      <div className="flex-1 overflow-y-auto py-4">
        {/* NEW AI DEMAND HUNTER BUTTON */}
        <div className="px-4 mb-6">
             <button
                onClick={() => setCurrentView('demand-hunter')}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-bold rounded-lg transition-all border ${
                  currentView === 'demand-hunter'
                    ? 'bg-rose-600 border-rose-500 text-white shadow-lg shadow-rose-900/20'
                    : 'bg-slate-800 border-slate-700 text-rose-400 hover:bg-rose-900/30 hover:border-rose-500/50'
                }`}
             >
                <i className="fa-solid fa-crosshairs animate-pulse"></i>
                AI Demand Hunter
             </button>
             <p className="text-[10px] text-slate-500 mt-2 px-1 text-center">Cari peluang pasar sebelum jualan.</p>
        </div>

        <div className="px-4 mb-6">
           <label className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-2 block">Business Mode</label>
           <div className="flex bg-slate-800 rounded-lg p-1">
              <button 
                onClick={() => setMode(BusinessMode.DIGITAL)}
                className={`flex-1 py-1 text-xs rounded-md transition-all ${mode === BusinessMode.DIGITAL ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                Digital
              </button>
              <button 
                onClick={() => setMode(BusinessMode.OFFLINE)}
                className={`flex-1 py-1 text-xs rounded-md transition-all ${mode === BusinessMode.OFFLINE ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
              >
                Offline
              </button>
           </div>
        </div>

        <nav className="px-2 space-y-1">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
                currentView === item.id
                  ? 'bg-indigo-600/20 text-indigo-300 border-r-2 border-indigo-500'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <i className={`fa-solid ${item.icon} w-5`}></i>
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-700">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500"></div>
            <div>
                <p className="text-sm font-medium text-white">Admin User</p>
                <p className="text-xs text-slate-400">Pro Plan</p>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;