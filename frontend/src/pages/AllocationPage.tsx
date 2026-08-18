import React, { useState, useEffect } from 'react';
import {
  GitMerge, Zap, AlertOctagon, CheckCircle2,
  Clock, ArrowRight, ShieldCheck, RefreshCw, Sparkles,
  Layers, Package, AlertTriangle
} from 'lucide-react';
import { Order, Product } from '../types';
import { api } from '../services/api';
import { SkeletonCard } from '../components/SkeletonLoader';

interface AllocationPageProps {
  initialOrderNumber?: string;
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
  onNavigateTab: (tab: string, param?: string) => void;
}

export const AllocationPage: React.FC<AllocationPageProps> = ({
  initialOrderNumber = '',
  showToast,
  onNavigateTab
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [solving, setSolving] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [oData, pData] = await Promise.all([
        api.getOrders(),
        api.getProducts()
      ]);
      setOrders(oData);
      setProducts(pData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAllocateOrder = async (orderId: number) => {
    setSolving(true);
    try {
      const res = await api.allocateOrder(orderId);
      setLastResult(res);
      showToast('success', 'Allocation Engine Solved', `Processed ${res.order_number}: ${res.status}.`);
      loadData();
    } catch (err: any) {
      showToast('error', 'Allocation Error', err.message);
    } finally {
      setSolving(false);
    }
  };

  const handleGlobalSolve = async () => {
    setSolving(true);
    try {
      const res = await api.runGlobalAllocation();
      showToast('success', 'Global Allocation Solved', `Evaluated all ${res.processed_orders_count} pending orders with priority solver.`);
      loadData();
    } catch (err: any) {
      showToast('error', 'Global Solver Error', err.message);
    } finally {
      setSolving(false);
    }
  };

  const pendingOrders = orders.filter(o => ['Created', 'Prioritized', 'Awaiting Allocation', 'Partially Allocated'].includes(o.status));
  const allocatedOrders = orders.filter(o => ['Allocated', 'Picking', 'Packing', 'QC', 'Ready for Dispatch', 'Dispatched', 'Delivered'].includes(o.status));

  // Competing Demo Spotlight: SKU-101
  const sku101 = products.find(p => p.sku === 'SKU-101');
  const ord1042 = orders.find(o => o.order_number === 'ORD-1042');
  const ord1048 = orders.find(o => o.order_number === 'ORD-1048');

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <GitMerge className="w-6 h-6 text-sky-400" />
            <span>Smart Inventory Allocation Center</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Priority-driven multi-order constraint solver and automated shortage exception generator.</p>
        </div>

        <button
          onClick={handleGlobalSolve}
          disabled={solving}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-slate-950 text-xs font-bold flex items-center space-x-2 shadow-lg shadow-sky-500/20 transition-all cursor-pointer disabled:opacity-50"
        >
          <Zap className={`w-4 h-4 ${solving ? 'animate-spin' : ''}`} />
          <span>{solving ? 'Running Solver...' : 'Run Global Smart Allocation'}</span>
        </button>
      </div>

      {/* Featured Conflict Demonstration: Order #1042 vs Order #1048 */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-sky-950/30 border border-sky-500/30 p-6 space-y-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold uppercase bg-sky-500/20 text-sky-400 border border-sky-500/40">
              FEATURED CONFLICT SCENARIO
            </span>
            <h2 className="text-base font-bold text-white">SKU-101 Constrained Competing Allocation</h2>
          </div>
          <span className="text-xs font-mono text-slate-400">Available Warehouse Pool: <strong className="text-emerald-400">{sku101?.available_quantity ?? 0} units</strong></span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Order #1042 Card */}
          <div className="p-5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-bold text-white">Order #1042</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  Priority Score: {ord1042?.priority_score || 94.2} (Critical)
                </span>
              </div>
              <span className="text-xs text-sky-400 font-medium">Platinum Tier</span>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <p>• Demanded: <strong className="text-white font-mono">10 units</strong> of SKU-101</p>
              <p>• Delivery SLA: <strong className="text-white">Due Today (&lt; 6 hrs)</strong></p>
              <p>• Allocation: <strong className="text-emerald-400 font-mono">{ord1042?.items?.[0]?.quantity_allocated ?? 0}/10 allocated</strong></p>
              <p>• Current Status: <span className="font-semibold text-amber-400">{ord1042?.status || 'Awaiting Allocation'}</span></p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => ord1042 && handleAllocateOrder(ord1042.id)}
                className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 border border-sky-500/30 text-xs font-semibold"
              >
                Allocate #1042
              </button>
            </div>
          </div>

          {/* Order #1048 Card */}
          <div className="p-5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-bold text-white">Order #1048</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">
                  Priority Score: {ord1048?.priority_score || 62.0} (Medium)
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">Standard Tier</span>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <p>• Demanded: <strong className="text-white font-mono">5 units</strong> of SKU-101</p>
              <p>• Delivery SLA: <strong className="text-white">3 Days standard</strong></p>
              <p>• Allocation: <strong className="text-slate-400 font-mono">{ord1048?.items?.[0]?.quantity_allocated ?? 0}/5 allocated</strong></p>
              <p>• Current Status: <span className="font-semibold text-slate-400">{ord1048?.status || 'Awaiting Allocation'}</span></p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => ord1048 && handleAllocateOrder(ord1048.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Allocate #1048
              </button>
            </div>
          </div>
        </div>

        {/* AI Solver Reasoning Output */}
        <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-slate-200 flex items-start space-x-3">
          <Sparkles className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-white">Solver Decision Logic:</span>
            <p>
              When available pool is constrained to 7 units, Order #1042 receives all 7 units (Partially Allocated) because it has the higher priority score (94.2) and same-day delivery deadline. Order #1048 receives 0 units. A 3-unit stock shortage exception and a 50-unit supplier replenishment recommendation are generated automatically.
            </p>
          </div>
        </div>
      </div>

      {/* Pending Orders Queue vs Allocated Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Queue */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base text-white">Awaiting Smart Allocation ({pendingOrders.length})</h3>
            </div>
          </div>

          <div className="space-y-2.5">
            {pendingOrders.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">All orders in warehouse have been allocated.</p>
            ) : (
              pendingOrders.map((o) => (
                <div
                  key={o.id}
                  className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 flex items-center justify-between text-xs transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-white">{o.order_number}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{o.customer_tier}</span>
                      <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                        o.priority_level === 'Critical' ? 'text-rose-400 bg-rose-500/20' : 'text-sky-400 bg-sky-500/20'
                      }`}>
                        Score: {o.priority_score}
                      </span>
                    </div>
                    <p className="text-slate-400 truncate max-w-xs">{o.customer_name} • {o.items?.length || 1} items</p>
                  </div>

                  <button
                    onClick={() => handleAllocateOrder(o.id)}
                    className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 border border-sky-500/30 font-semibold"
                  >
                    Allocate
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Successfully Allocated Orders */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-base text-white">Allocated & In Fulfillment ({allocatedOrders.length})</h3>
            </div>
            <button onClick={() => onNavigateTab('picking')} className="text-xs text-sky-400 hover:text-sky-300 font-semibold">
              Go to Picking &rarr;
            </button>
          </div>

          <div className="space-y-2.5">
            {allocatedOrders.slice(0, 5).map((o) => (
              <div
                key={o.id}
                className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white">{o.order_number}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {o.status}
                    </span>
                  </div>
                  <p className="text-slate-400">{o.customer_name}</p>
                </div>
                <button
                  onClick={() => onNavigateTab('orders', o.order_number)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  View Details
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
