import React from 'react';
import {
  LayoutDashboard, ShoppingCart, Boxes, GitMerge,
  Navigation, PackageCheck, Truck, AlertOctagon,
  BarChart3, Bot, FlaskConical, Settings,
  ChevronLeft, ChevronRight, Warehouse, Activity
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  openExceptionsCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  collapsed,
  setCollapsed,
  openExceptionsCount
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'allocation', label: 'Allocation', icon: GitMerge },
    { id: 'picking', label: 'Picking', icon: Navigation },
    { id: 'packing-qc', label: 'Packing & QC', icon: PackageCheck },
    { id: 'dispatch', label: 'Dispatch', icon: Truck },
    { id: 'exceptions', label: 'Exceptions', icon: AlertOctagon, badge: openExceptionsCount > 0 ? openExceptionsCount : undefined },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'copilot', label: 'AI Assistant', icon: Bot, highlight: true },
    { id: 'simulator', label: 'Simulator', icon: FlaskConical },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      className={`fixed left-0 top-0 bottom-0 z-40 bg-[#090d16]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col transition-all duration-300 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80">
        <div className="flex items-center space-x-3 overflow-hidden cursor-pointer" onClick={() => setCurrentTab('dashboard')}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 via-cyan-500 to-emerald-400 p-0.5 shadow-lg shadow-sky-500/20 flex-shrink-0 flex items-center justify-center">
            <div className="w-full h-full bg-[#090d16] rounded-[10px] flex items-center justify-center">
              <Warehouse className="w-5 h-5 text-sky-400" />
            </div>
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-base tracking-tight text-white">SmartStock</span>
                <span className="text-xs px-1.5 py-0.5 rounded font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">AI</span>
              </div>
              <span className="text-[10px] text-slate-400 tracking-wider uppercase font-medium">Ops & Fulfillment</span>
            </div>
          )}
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-all group relative ${
                isActive
                  ? 'bg-gradient-to-r from-sky-500/20 to-sky-500/5 text-sky-400 border border-sky-500/30 shadow-sm shadow-sky-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              } ${item.highlight && !isActive ? 'text-cyan-300' : ''}`}
            >
              <Icon
                className={`w-5 h-5 flex-shrink-0 transition-colors ${
                  isActive
                    ? 'text-sky-400'
                    : item.highlight
                    ? 'text-cyan-400 group-hover:text-cyan-300'
                    : 'text-slate-400 group-hover:text-slate-200'
                }`}
              />

              {!collapsed && (
                <span className="ml-3 truncate">{item.label}</span>
              )}

              {!collapsed && item.badge !== undefined && (
                <span className="ml-auto px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  {item.badge}
                </span>
              )}

              {collapsed && item.badge !== undefined && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* System Status Footer */}
      <div className="p-3 border-t border-slate-800/80">
        <div className={`p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          <div className="relative flex-shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 block" />
            <span className="absolute -inset-0.5 rounded-full bg-emerald-400/50 animate-ping" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200 truncate">Live Warehouse Hub</p>
                <span className="text-[10px] font-mono text-emerald-400">99.9%</span>
              </div>
              <p className="text-[10px] text-slate-500">FastAPI & SQLite Sync</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
