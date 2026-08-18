import React from 'react';
import {
  Sparkles, AlertOctagon, TrendingUp, CheckCircle2,
  Clock, Package, Boxes, Zap, ArrowUpRight,
  ShieldCheck, AlertTriangle, ChevronRight, Play
} from 'lucide-react';
import { DashboardMetrics, Product } from '../types';
import { SkeletonCard } from '../components/SkeletonLoader';

interface DashboardPageProps {
  metrics: DashboardMetrics | null;
  loading: boolean;
  onApplyDecision: (decisionId: number) => void;
  onNavigate: (tab: string, param?: string) => void;
  onPlaceReorderPO: (recId: number) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  metrics,
  loading,
  onApplyDecision,
  onNavigate,
  onPlaceReorderPO
}) => {
  if (loading || !metrics) {
    return (
      <div className="p-8 space-y-6">
        <div className="h-8 bg-slate-800 rounded-xl w-64 skeleton-box" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  const spotlightDecision = metrics.ai_operational_decisions?.[0];

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Warehouse Command Center</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE TELEMETRY</span>
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">Autonomous fulfillment dispatch, priority scoring, and continuous operational intelligence.</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => onNavigate('simulator')}
            className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center space-x-2 transition-all"
          >
            <span>What-If Simulator</span>
          </button>
          <button
            onClick={() => onNavigate('copilot')}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 shadow-lg shadow-sky-500/20 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Copilot</span>
          </button>
        </div>
      </div>

      {/* AI Decision Center Spotlight Banner */}
      {spotlightDecision && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950/40 to-slate-900 border border-sky-500/40 p-6 shadow-2xl shadow-sky-950/50">
          <div className="absolute top-0 right-0 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
          
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="flex items-center space-x-2.5">
                <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold uppercase bg-rose-500 text-white tracking-wide">
                  CRITICAL AI DECISION
                </span>
                <span className="text-xs text-sky-400 font-mono font-semibold">Priority Engine • SKU-101</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                {spotlightDecision.title}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {spotlightDecision.reasoning}
              </p>
            </div>

            <div className="flex items-center space-x-3 flex-shrink-0">
              {spotlightDecision.is_applied ? (
                <span className="px-4 py-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-xs font-bold flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Decision Applied & Persisted</span>
                </span>
              ) : (
                <button
                  onClick={() => onApplyDecision(spotlightDecision.id)}
                  className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center space-x-2 shadow-lg shadow-sky-500/25 transition-all cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Apply Decision</span>
                </button>
              )}
              <button
                onClick={() => onNavigate('orders', 'ORD-1042')}
                className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors"
              >
                <span>View Order</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Orders */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Orders</span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-white font-mono">{metrics.total_orders}</span>
            <span className="text-xs text-sky-400 flex items-center font-medium">
              <span>{metrics.allocated_orders} active</span>
            </span>
          </div>
        </div>

        {/* Pending Orders */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Orders</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-amber-400 font-mono">{metrics.pending_orders}</span>
            <span className="text-xs text-amber-400/80 font-medium">Queue</span>
          </div>
        </div>

        {/* Low & Critical Stock */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Critical Stock</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-rose-400 font-mono">{metrics.critical_stock_count + metrics.out_of_stock_count}</span>
            <span className="text-xs text-slate-400">+{metrics.low_stock_count} Low</span>
          </div>
        </div>

        {/* Open Exceptions */}
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md hover:border-slate-700 transition-all cursor-pointer" onClick={() => onNavigate('exceptions')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Open Exceptions</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
              <AlertOctagon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-white font-mono">{metrics.open_exceptions_count}</span>
            <span className="text-xs font-semibold text-rose-400 flex items-center">
              <span>{metrics.critical_exceptions_count} Critical</span>
              <ArrowUpRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Main Dual Grid: Warehouse Health Score & Bottleneck Alert Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Warehouse Health Score Card (1 col) */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-base text-white">Warehouse Health</h3>
            </div>
            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              OPTIMAL
            </span>
          </div>

          <div className="flex items-center justify-center py-2">
            <div className="relative w-36 h-36 flex items-center justify-center">
              {/* Outer Ring */}
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="8" className="text-slate-800" fill="transparent" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeDasharray={264}
                  strokeDashoffset={264 - (264 * (metrics.warehouse_health_score / 100))}
                  strokeLinecap="round"
                  className="text-emerald-400 transition-all duration-1000 ease-out"
                  fill="transparent"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-extrabold text-white font-mono">{metrics.warehouse_health_score}%</span>
                <span className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Composite</span>
              </div>
            </div>
          </div>

          {/* Health Category Breakdown */}
          <div className="space-y-2.5 text-xs">
            {Object.entries(metrics.health_breakdown || {}).map(([key, val]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span className="capitalize">{key.replace('_', ' ')}</span>
                  <span className="font-mono font-semibold text-emerald-400">{val}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Operational Bottlenecks & Efficiency (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Bottleneck Banner */}
          {metrics.active_bottlenecks && metrics.active_bottlenecks.length > 0 && (
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-4">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 flex-shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40">
                    BOTTLENECK DETECTED
                  </span>
                  <span className="text-xs font-semibold text-white">
                    {metrics.active_bottlenecks[0].zone} • {metrics.active_bottlenecks[0].stage} (+{metrics.active_bottlenecks[0].variance_pct}% latency)
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {metrics.active_bottlenecks[0].recommendation}
                </p>
              </div>
              <button
                onClick={() => onNavigate('analytics')}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold flex-shrink-0 transition-colors"
              >
                Inspect Telemetry
              </button>
            </div>
          )}

          {/* Low Stock & Critical Inventory Spotlight */}
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Boxes className="w-5 h-5 text-sky-400" />
                <h3 className="font-bold text-base text-white">Predictive Low Stock Warnings</h3>
              </div>
              <button
                onClick={() => onNavigate('inventory')}
                className="text-xs text-sky-400 hover:text-sky-300 font-semibold flex items-center space-x-1"
              >
                <span>View Full Catalog</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                    <th className="pb-3 font-semibold">SKU & Product</th>
                    <th className="pb-3 font-semibold">Location</th>
                    <th className="pb-3 font-semibold">Available</th>
                    <th className="pb-3 font-semibold">Reorder Pt</th>
                    <th className="pb-3 font-semibold">Stockout Forecast</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {metrics.low_stock_products?.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3">
                        <div className="font-semibold text-white">{p.sku}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{p.name}</div>
                      </td>
                      <td className="py-3 font-mono text-slate-300">{p.location}</td>
                      <td className="py-3">
                        <span className={`font-mono font-bold ${
                          p.available_quantity === 0 ? 'text-rose-400' :
                          p.available_quantity <= p.reorder_point / 2 ? 'text-rose-400' : 'text-amber-400'
                        }`}>
                          {p.available_quantity} units
                        </span>
                      </td>
                      <td className="py-3 font-mono text-slate-400">{p.reorder_point}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                          ~{p.days_until_stockout ?? 0.8} days
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => onPlaceReorderPO(p.id)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 border border-sky-500/30 text-xs font-semibold transition-colors"
                        >
                          Reorder +{p.reorder_qty}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-5 h-5 text-sky-400" />
            <h3 className="font-bold text-base text-white">Live Warehouse Activity Stream</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">Real-time SQLite Audit Trail</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {metrics.recent_activity?.slice(0, 6).map((log) => (
            <div
              key={log.id}
              className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800/80 flex items-start space-x-3"
            >
              <div className="w-2 h-2 rounded-full bg-sky-400 mt-1.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-white truncate">{log.action}</p>
                  <span className="text-[10px] text-slate-500 font-mono flex-shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{log.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
