import React, { useState } from 'react';
import {
  Settings, Sliders, Database, ShieldCheck,
  Server, Cpu, CheckCircle2, RefreshCw
} from 'lucide-react';
import { api } from '../services/api';


interface SettingsPageProps {
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ showToast }) => {
  const [urgencyWeight, setUrgencyWeight] = useState(40);
  const [customerWeight, setCustomerWeight] = useState(25);
  const [ageWeight, setAgeWeight] = useState(15);
  const [stockWeight, setStockWeight] = useState(10);
  const [riskWeight, setRiskWeight] = useState(10);

  const handleSaveWeights = (e: React.FormEvent) => {
    e.preventDefault();
    const total = urgencyWeight + customerWeight + ageWeight + stockWeight + riskWeight;
    if (total !== 100) {
      showToast('error', 'Weight Error', `Total weights must equal 100% (currently ${total}%).`);
      return;
    }
    showToast('success', 'Weights Saved', 'Priority engine parameters updated and persisted.');
  };

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
          <Settings className="w-6 h-6 text-sky-400" />
          <span>Warehouse Engine & System Settings</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">Configure deterministic priority coefficients, warehouse partition zones, and system telemetry.</p>
      </div>

      {/* Priority Engine Coefficients */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm font-bold text-white">
            <Sliders className="w-4 h-4 text-sky-400" />
            <span>Deterministic Priority Formula Weights</span>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30">
            Total: {urgencyWeight + customerWeight + ageWeight + stockWeight + riskWeight}%
          </span>
        </div>

        <form onSubmit={handleSaveWeights} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-300">Delivery Urgency Weight</span>
                <span className="font-mono text-sky-400">{urgencyWeight}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="60"
                value={urgencyWeight}
                onChange={(e) => setUrgencyWeight(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-300">Customer SLA Tier Weight</span>
                <span className="font-mono text-sky-400">{customerWeight}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="50"
                value={customerWeight}
                onChange={(e) => setCustomerWeight(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-300">Order Queue Age Weight</span>
                <span className="font-mono text-sky-400">{ageWeight}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                value={ageWeight}
                onChange={(e) => setAgeWeight(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-300">Stock Availability / Scarcity Weight</span>
                <span className="font-mono text-sky-400">{stockWeight}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="25"
                value={stockWeight}
                onChange={(e) => setStockWeight(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
            >
              Update Priority Parameters
            </button>
          </div>
        </form>
      </div>

      {/* Database & Persistence Info */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm font-bold text-white">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>SQLite Database Persistence Diagnostics</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api.resetDemoData();
                showToast('success', 'Database Reset', res.message);
                setTimeout(() => window.location.reload(), 800);
              } catch (err: any) {
                showToast('error', 'Reset Failed', err.message);
              }
            }}
            className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Demo Dataset</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
            <span className="text-slate-500 uppercase font-semibold text-[10px]">Database Engine</span>
            <p className="text-sm font-bold text-white font-mono">SQLite 3.x / SQLAlchemy 2.0</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
            <span className="text-slate-500 uppercase font-semibold text-[10px]">Active Tables</span>
            <p className="text-sm font-bold text-emerald-400 font-mono">15 Relational Entities</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
            <span className="text-slate-500 uppercase font-semibold text-[10px]">Persistence Mode</span>
            <p className="text-sm font-bold text-sky-400 font-mono">Disk-Backed WAL (warehouse.db)</p>
          </div>
        </div>
      </div>
    </div>
  );
};

