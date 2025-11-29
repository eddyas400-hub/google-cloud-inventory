
import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, ArrowRightLeft, Settings, Menu, X, LogOut, FileText, Users, Wifi, WifiOff } from 'lucide-react';
import { useConfig } from './ConfigProvider';
import { logout } from '../services/store';

const ServerStatusIndicator = () => {
  const { serverConfig, loading } = useConfig();

  if (loading) {
    return (
      <div className="flex items-center gap-1 text-xs text-slate-500">
        <div className="w-2 h-2 rounded-full bg-slate-400 animate-pulse"></div>
        Checking...
      </div>
    );
  }

  if (!serverConfig) {
    return (
      <div className="flex items-center gap-1 text-xs text-slate-500">
        <WifiOff size={12} />
        Unknown
      </div>
    );
  }

  const isOnline = serverConfig.status === 'online';

  return (
    <div className={`flex items-center gap-1 text-xs ${isOnline ? 'text-green-600' : 'text-red-600'}`}>
      {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
      {isOnline ? 'Online' : 'Offline'}
    </div>
  );
};

const Sidebar = ({ isOpen, toggle, onLogout, currentUser }: { isOpen: boolean; toggle: () => void; onLogout: () => void; currentUser: any }) => {
  const location = useLocation();

  // Only show users link for admin users
  const links = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/inventory', icon: Package, label: 'Inventory' },
    ...(currentUser?.role === 'admin' ? [{ to: '/users', icon: Users, label: 'Users' }] : []),
  ];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } md:translate-x-0 md:static md:inset-auto print:hidden`}
    >
      <div className="flex items-center justify-between p-4 h-16 border-b border-slate-700">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
            <span className="text-white text-lg">S</span>
          </div>
          StockMaster
        </div>
        <button onClick={toggle} className="md:hidden text-slate-400 hover:text-white">
          <X size={24} />
        </button>
      </div>

      <nav className="p-4 space-y-1">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.to;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => {
                if (window.innerWidth < 768) toggle();
              }}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon size={20} />
              <span className="font-medium">{link.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="absolute bottom-0 w-full p-4 border-t border-slate-700">
        <div className="pb-2">
          <ServerStatusIndicator />
        </div>
        <button
          className="flex items-center gap-3 w-full px-4 py-3 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
          onClick={onLogout}
        >
          <LogOut size={20} />
          <span className="font-medium">Logout</span>
        </button>
      </div>
    </aside>
  );
};

export const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const navigate = useNavigate();

  const { currentUser, refreshUser } = useConfig();

  // State to track logout action to force re-render if needed
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    console.log("Logout function called");
    try {
      // Perform actual logout (removes token from localStorage)
      await logout();
      console.log("Logout service completed");
      // Update local state to indicate we're logging out
      setIsLoggingOut(true);
      // Instead of refreshUser (which may cause delays), clear the token and redirect immediately
      // The ConfigProvider should detect the missing token automatically on next render
    } catch (error) {
      console.error('Logout error:', error);
      alert('Error logging out: ' + (error as Error).message);
      setIsLoggingOut(false);
      return; // Exit if logout fails
    }

    console.log("Redirecting to login...");
    // Redirect to login page immediately and force a reload
    window.location.href = `${window.location.origin}${window.location.pathname}#/login`;
    // Force reload after a short delay to ensure navigation occurs
    setTimeout(() => {
      window.location.reload();
    }, 100);
  };


  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden print:bg-white print:h-auto print:overflow-visible">
      <Sidebar isOpen={sidebarOpen} toggle={() => setSidebarOpen(!sidebarOpen)} onLogout={handleLogout} currentUser={currentUser} />

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}


      <div className="flex-1 flex flex-col h-full overflow-hidden print:h-auto print:overflow-visible">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 shadow-sm z-10 print:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <Menu size={24} />
          </button>

          <div className="flex items-center gap-4 ml-auto">
             <div className="flex flex-col items-end">
                {currentUser ? (
                  <>
                    <span className="text-sm font-semibold text-slate-800">{currentUser.name}</span>
                    <span className="text-xs text-slate-500">{currentUser.role?.toUpperCase()}</span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-semibold text-slate-800">Guest</span>
                    <span className="text-xs text-slate-500">Not logged in</span>
                  </>
                )}
             </div>
             <div className="h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold border-2 border-white shadow-sm">
                AU
             </div>
             <button
               className="hidden md:block p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
               onClick={() => {
                 const { serverConfig } = useConfig();
                 if (serverConfig) {
                   alert(`Server Status: ${serverConfig.status}\nAPI URL: ${serverConfig.apiUrl}\nLast Check: ${serverConfig.timestamp}\n\nTip: If server is offline, you can set VITE_USE_MOCK_DATA=true in your .env file to use demo data.`);
                 } else {
                   alert('Server configuration not available');
                 }
               }}
               title="Server Configuration"
             >
               <Settings size={20} />
             </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-8 print:p-0 print:overflow-visible">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
