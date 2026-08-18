import React, { useState, useEffect } from 'react';
import {
  FlaskConical, Sliders, Play, RotateCcw,
  Sparkles, CheckCircle2, AlertOctagon, Clock,
  ArrowRight, ShieldCheck, TrendingUp
} from 'lucide-react';
import { Product, SimulatorResponse } from '../types';
import { api } from '../services/api';
import { SkeletonCard } from '../components/SkeletonLoader';

export const SimulatorPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState('SKU-101');
  const [simulatedStock, setSimulatedStock] = useState(15);
  const [modifyDemandPct, setModifyDemandPct] = useState(0);
  const [pickerCount, setPickerCount] = useState(10);
  const [boostOrder, setBoostOrder] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimulatorResponse | null>(null);

  useEffect(() => {
    api.getProducts().then((data) => {
      setProducts(data);
      const initial = data.find(p => p.sku === 'SKU-101') || data[0];
      if (initial) {
        setSelectedSku(initial.sku);
        setSimulatedStock(15); // Default demo what-if scenario: 7 actual -> 15 simulated
      }
    });
  }, []);

  const handleRunSimulation = async () => {
    setLoading(true);
    try {
      const resp = await api.runSimulation({
        sku: selectedSku,
        simulated_stock: simulatedStock,
        modify_demand_pct: modifyDemandPct,
        picker_count: pickerCount,
        boost_priority_orders: boostOrder ? ['ORD-1048'] : []
      });
      setResult(resp);
    } catch (err) {
      console.error('Simulation error', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSku) {
      handleRunSimulation();
    }
  }, [selectedSku, simulatedStock, modifyDemandPct, pickerCount, boostOrder]);

  const activeProduct = products.find(p => p.sku === selectedSku);

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <FlaskConical className="w-6 h-6 text-sky-400" />
            <span>Warehouse What-If Simulation Sandbox</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Parametric stress-testing and predictive allocation modeling with zero database side-effects.</p>
        </div>

        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>ISOLATED IN-MEMORY ENGINE</span>
        </div>
      </div>

      {/* Simulator Controls Card */}
      <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800/80 space-y-6">
        <div className="flex items-center space-x-2 text-sm font-bold text-white">
          <Sliders className="w-4 h-4 text-sky-400" />
          <span>Simulation Parameters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          {/* Parameter 1: Select SKU */}
          <div className="space-y-2">
            <label className="text-slate-400 font-semibold block">Target Inventory SKU</label>
            <select
              value={selectedSku}
              onChange={(e) => {
                setSelectedSku(e.target.value);
                const prod = products.find(p => p.sku === e.target.value);
                if (prod) setSimulatedStock(prod.available_quantity + 8);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono focus:outline-none focus:border-sky-500"
            >
              {products.map((p) => (
                <option key={p.id} value={p.sku}>
                  {p.sku} - {p.name} (Actual: {p.available_quantity})
                </option>
              ))}
            </select>
          </div>

          {/* Parameter 2: Simulated Stock Slider */}
          <div className="space-y-2">
            <div className="flex justify-between font-semibold">
              <label className="text-slate-400">Simulated Available Stock</label>
              <span className="font-mono text-sky-400 text-sm font-bold">{simulatedStock} units</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              value={simulatedStock}
              onChange={(e) => setSimulatedStock(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>0</span>
              <span>Actual: {activeProduct?.available_quantity ?? 7}</span>
              <span>50</span>
            </div>
          </div>

          {/* Parameter 3: Demand Surge % */}
          <div className="space-y-2">
            <div className="flex justify-between font-semibold">
              <label className="text-slate-400">Demand Stress Surge</label>
              <span className="font-mono text-amber-400 text-sm font-bold">{modifyDemandPct >= 0 ? `+${modifyDemandPct}%` : `${modifyDemandPct}%`}</span>
            </div>
            <input
              type="range"
              min="-50"
              max="100"
              step="10"
              value={modifyDemandPct}
              onChange={(e) => setModifyDemandPct(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>-50%</span>
              <span>Baseline</span>
              <span>+100%</span>
            </div>
          </div>

          {/* Parameter 4: Pickers Deployed */}
          <div className="space-y-2">
            <div className="flex justify-between font-semibold">
              <label className="text-slate-400">Active Pickers</label>
              <span className="font-mono text-emerald-400 text-sm font-bold">{pickerCount} staff</span>
            </div>
            <input
              type="range"
              min="2"
              max="25"
              value={pickerCount}
              onChange={(e) => setPickerCount(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>2 min</span>
              <span>10 avg</span>
              <span>25 max</span>
            </div>
          </div>
        </div>
      </div>

      {/* Results Comparison Grid */}
      {result && (
        <div className="space-y-6">
          {/* Executive KPI Impact Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-1">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Before (Actual Baseline)</span>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-extrabold text-slate-400 font-mono">{result.actual_stock} units</span>
                <span className="text-xs font-bold text-amber-400">({result.fulfillment_rate_before}% fill rate)</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-1">
              <span className="text-xs font-semibold text-sky-400 uppercase tracking-wider">After (Simulated State)</span>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-extrabold text-emerald-400 font-mono">{result.simulated_stock} units</span>
                <span className="text-xs font-bold text-emerald-400">({result.fulfillment_rate_after}% fill rate)</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-1">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Throughput Cycle Impact</span>
              <p className="text-xs text-slate-300 line-clamp-2">{result.bottleneck_impact}</p>
            </div>
          </div>

          {/* Decision Summary Insight */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/40 via-slate-900 to-slate-950 border border-sky-500/30 flex items-start space-x-3 text-xs text-slate-200">
            <Sparkles className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-white block mb-0.5">Simulation Reasoning & Impact Analysis</span>
              <p className="leading-relaxed">{result.decision_summary}</p>
            </div>
          </div>

          {/* Detailed Side-by-Side Impact Table */}
          <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Simulated Orders Impact Breakdown ({result.orders_impacted.length} Competing Orders)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase font-semibold">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Priority Score</th>
                    <th className="py-3 px-4">Demanded</th>
                    <th className="py-3 px-4">BEFORE Allocation</th>
                    <th className="py-3 px-4">AFTER Allocation</th>
                    <th className="py-3 px-4">Engine Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {result.orders_impacted.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-white">{item.order_number}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.priority_score >= 90 ? 'bg-rose-500/20 text-rose-400' : 'bg-sky-500/20 text-sky-400'
                        }`}>
                          {item.priority_score} • {item.priority_level}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-300">{item.quantity_demanded} units</td>
                      <td className="py-3.5 px-4 font-mono">
                        <span className="text-slate-400">{item.allocated_before} units</span>
                        <span className="text-[10px] text-slate-500 block">({item.fulfillment_status_before})</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        <span className={item.allocated_after > item.allocated_before ? 'text-emerald-400' : 'text-slate-300'}>
                          {item.allocated_after} units
                        </span>
                        <span className="text-[10px] text-emerald-400/80 block">({item.fulfillment_status_after})</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 max-w-xs">{item.explanation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
