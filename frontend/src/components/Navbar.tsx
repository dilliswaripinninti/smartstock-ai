import React, { useState, useEffect } from 'react';
import {
  Search, Bell, MapPin, Sparkles, CheckCheck,
  ExternalLink, ChevronDown, User as UserIcon
} from 'lucide-react';
import { Notification } from '../types';

interface NavbarProps {
  collapsed: boolean;
  onOpenSearch: () => void;
  notifications: Notification[];
  onMarkNotificationRead: (id: number) => void;
  onMarkAllRead: () => void;
  onOpenCopilot: () => void;
  onNavigateTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  collapsed,
  onOpenSearch,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  onOpenCopilot,
  onNavigateTab
}) => {
  const [showNotifs, setShowNotifs] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState('Alpha Logistics Hub (Main)');
  const [showWarehouseMenu, setShowWarehouseMenu] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setCurrentTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + ' UTC');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <header
      className={`fixed top-0 right-0 z-30 h-16 bg-[#090d16]/90 backdrop-blur-xl border-b border-slate-800/80 flex items-center justify-between px-6 transition-all duration-300 ${
        collapsed ? 'left-20' : 'left-64'
      }`}
    >
      {/* Left: Global Search trigger & Warehouse selector */}
      <div className="flex items-center space-x-4 flex-1 max-w-xl">
        <button
          onClick={onOpenSearch}
          className="w-full max-w-md flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 hover:border-sky-500/40 hover:text-slate-200 transition-all text-sm group"
        >
          <div className="flex items-center space-x-2.5">
            <Search className="w-4 h-4 text-slate-400 group-hover:text-sky-400 transition-colors" />
            <span className="truncate">Search orders, SKUs, locations, exceptions...</span>
          </div>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-mono font-medium text-slate-400 bg-slate-800 border border-slate-700 rounded">
            Ctrl+K
          </kbd>
        </button>

        {/* Warehouse Selector */}
        <div className="relative hidden md:block">
          <button
            onClick={() => setShowWarehouseMenu(!showWarehouseMenu)}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-sky-400" />
            <span>{selectedWarehouse}</span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>

          {showWarehouseMenu && (
            <div className="absolute left-0 mt-2 w-64 bg-[#0e1424] border border-slate-800 rounded-xl shadow-2xl p-1.5 z-50">
              {['Alpha Logistics Hub (Main)', 'West Coast DC (San Jose)', 'Euro Airfreight Gateway (Frankfurt)'].map((wh) => (
                <button
                  key={wh}
                  onClick={() => {
                    setSelectedWarehouse(wh);
                    setShowWarehouseMenu(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    selectedWarehouse === wh ? 'bg-sky-500/20 text-sky-400' : 'text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  {wh}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls: Copilot trigger, Clock, Notifications, User */}
      <div className="flex items-center space-x-3.5">
        {/* Quick Copilot Trigger */}
        <button
          onClick={onOpenCopilot}
          className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500/20 via-cyan-500/20 to-emerald-500/20 hover:from-sky-500/30 hover:to-emerald-500/30 border border-sky-500/30 text-sky-300 text-xs font-semibold shadow-sm shadow-sky-500/10 transition-all group"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 group-hover:rotate-12 transition-transform" />
          <span>Ask AI Copilot</span>
        </button>

        {/* Live Clock */}
        <div className="hidden lg:flex items-center px-3 py-1.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs font-mono text-slate-400">
          <span>{currentTime || '11:18:00 UTC'}</span>
        </div>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="relative p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#0e1424] border border-slate-800 rounded-2xl shadow-2xl p-4 z-50 max-h-[480px] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-sm text-white">Notifications</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">
                    {unreadCount} new
                  </span>
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllRead}
                    className="flex items-center space-x-1 text-xs text-slate-400 hover:text-sky-400 transition-colors"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto py-2 space-y-2 mt-1">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">No notifications</p>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        onMarkNotificationRead(notif.id);
                        if (notif.action_url?.includes('inventory')) onNavigateTab('inventory');
                        else if (notif.action_url?.includes('exceptions')) onNavigateTab('exceptions');
                        else if (notif.action_url?.includes('allocation')) onNavigateTab('allocation');
                        setShowNotifs(false);
                      }}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        notif.is_read
                          ? 'bg-slate-900/40 border-slate-800/60 opacity-60'
                          : 'bg-slate-900/80 border-slate-700/80 hover:border-sky-500/40'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <p className="text-xs font-semibold text-white truncate pr-2">{notif.title}</p>
                        <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          notif.severity === 'critical' ? 'bg-rose-500/20 text-rose-400' :
                          notif.severity === 'warning' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-sky-500/20 text-sky-400'
                        }`}>
                          {notif.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">{notif.message}</p>
                      <span className="text-[10px] text-slate-500 mt-2 block font-mono">
                        {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar */}
        <div className="flex items-center space-x-2.5 pl-2 border-l border-slate-800/80">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 p-0.5 flex-shrink-0">
            <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center overflow-hidden">
              <UserIcon className="w-4 h-4 text-sky-400" />
            </div>
          </div>
          <div className="hidden xl:block text-left">
            <p className="text-xs font-semibold text-white leading-tight">Alex Chen</p>
            <p className="text-[10px] text-slate-400">Warehouse Lead</p>
          </div>
        </div>
      </div>
    </header>
  );
};
