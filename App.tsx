import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { auth } from './services/firebase';
import Auth from './components/Auth';
import Sidebar from './components/Sidebar';
import LeadForm from './components/LeadForm';
import CRM from './components/CRM';
import OfflineTools from './components/OfflineTools';
import DemandHunter from './components/DemandHunter';
import { BusinessMode, ProductContext } from './types';

// Mock Product Context (This could also be moved to Firestore later)
const DEFAULT_PRODUCT: ProductContext = {
  name: "SalesFlow Accelerator 2.0",
  description: "An all-in-one automated sales system that helps business owners capture leads and convert them using AI-driven psychology.",
  targetAudience: "Small Business Owners and Digital Marketers",
  price: "$199 Lifetime Access"
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard');
  const [businessMode, setBusinessMode] = useState<BusinessMode>(BusinessMode.DIGITAL);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = () => {
      signOut(auth);
  };

  if (loading) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50 text-indigo-600">
              <i className="fa-solid fa-circle-notch fa-spin text-4xl"></i>
          </div>
      );
  }

  if (!user) {
      return <Auth />;
  }

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <p className="text-slate-500 text-sm font-medium uppercase mb-2">Welcome</p>
                <h3 className="text-xl font-bold text-slate-800 truncate">{user.email}</h3>
                <span className="text-green-500 text-xs font-bold">Online</span>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <p className="text-slate-500 text-sm font-medium uppercase mb-2">Business Mode</p>
                <h3 className="text-xl font-bold text-slate-800">{businessMode}</h3>
            </div>
             <div className="col-span-1 md:col-span-2 bg-indigo-50 p-6 rounded-xl border border-indigo-100 flex items-center gap-4">
                 <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600">
                     <i className="fa-solid fa-database"></i>
                 </div>
                 <div>
                     <h3 className="font-bold text-indigo-900">Cloud Sync Active</h3>
                     <p className="text-sm text-indigo-700">All your leads, inventory, and suppliers are synced to Firebase.</p>
                 </div>
             </div>
          </div>
        );
      case 'crm':
        return <CRM userId={user.uid} productContext={DEFAULT_PRODUCT} />;
      case 'demand-hunter':
        return <DemandHunter />;
      case 'funnel':
        return (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800">Lead Magnet Preview</h2>
                <span className="text-sm bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full">Live Mode</span>
            </div>
            <p className="text-slate-600 max-w-2xl">This is the simulated form your customers will see. Data is saved to your Cloud Database.</p>
            <LeadForm userId={user.uid} />
          </div>
        );
      case 'pos':
        return <OfflineTools view="pos" userId={user.uid} />;
      case 'inventory':
        return <OfflineTools view="inventory" userId={user.uid} />;
      case 'suppliers':
        return <OfflineTools view="suppliers" userId={user.uid} />;
      case 'settings':
        return (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 max-w-2xl">
                <h2 className="text-2xl font-bold text-slate-800 mb-6">Settings</h2>
                <div className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Account</label>
                        <input type="text" value={user.email || ''} readOnly className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded text-slate-500 cursor-not-allowed" />
                    </div>
                    <div>
                         <button onClick={handleLogout} className="bg-red-50 text-red-600 px-4 py-2 rounded-lg font-medium hover:bg-red-100 transition">
                            Sign Out
                         </button>
                    </div>
                </div>
            </div>
        );
      default:
        return <div>Select a module from the sidebar.</div>;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar 
        currentView={currentView} 
        setCurrentView={setCurrentView} 
        mode={businessMode}
        setMode={setBusinessMode}
      />
      
      <main className="ml-64 flex-1 p-8 h-screen overflow-hidden flex flex-col">
        <header className="flex justify-between items-center mb-8 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 capitalize">{currentView.replace('-', ' ')}</h1>
            <p className="text-slate-500 text-sm">Real-time Cloud Dashboard</p>
          </div>
          <div className="flex gap-4">
             <div className="bg-white px-4 py-2 rounded-lg shadow-sm border border-slate-200 text-sm font-medium text-slate-600 flex items-center gap-2">
                <i className="fa-solid fa-user-circle text-indigo-600"></i>
                {user.email}
             </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;