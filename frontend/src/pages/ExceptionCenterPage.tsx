import React, { useState, useEffect } from 'react';
import {
  AlertOctagon, CheckCircle2, Zap, ArrowRight,
  Filter, Search, ShieldAlert, Sparkles, X, ChevronRight
} from 'lucide-react';
import { WarehouseException } from '../types';
import { api } from '../services/api';
import { SkeletonCard } from '../components/SkeletonLoader';

interface ExceptionCenterPageProps {
  initialCode?: string;
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
  onNavigateTab: (tab: string, param?: string) => void;
}

export const ExceptionCenterPage: React.FC<ExceptionCenterPageProps> = ({
  initialCode = '',
  showToast,
  onNavigateTab
}) => {
  const [exceptions, setExceptions] = useState<WarehouseException[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [resolveNotes, setResolveNotes] = useState('');

  const fetchExceptions = async () => {
    setLoading(true);
    try {
      const data = await api.getExceptions({
        status: statusFilter !== 'All' ? statusFilter : undefined,
        severity: severityFilter !== 'All' ? severityFilter : undefined
      });
      setExceptions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExceptions();
  }, [statusFilter, severityFilter]);

  const handleResolve = async (exceptionId: number, autoRecommendation: string) => {
    try {
      const notes = resolveNotes || `Applied AI decision recommendation: ${autoRecommendation}`;
      const res = await api.resolveException(exceptionId, notes, 'Operations Lead');
      showToast('success', 'Exception Resolved', `${res.exception_code} successfully resolved and archived in decision logs.`);
      setResolvingId(null);
      setResolveNotes('');
      fetchExceptions();
    } catch (err: any) {
      showToast('error', 'Resolution Error', err.message);
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'Critical': return 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse';
      case 'High': return 'bg-orange-500/20 text-orange-400 border-orange-500/40';
      case 'Medium': return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
      default: return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <AlertOctagon className="w-6 h-6 text-rose-400" />
            <span>Operational Exception & Decision Hub</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Autonomous problem detection, AI decision formulation, and audited resolution lifecycle.</p>
        </div>

        {/* Visual Workflow Diagram */}
        <div className="hidden md:flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs font-mono">
          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 font-bold">1. EXCEPTION</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-400 font-bold">2. DECISION</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">3. RESOLUTION</span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80">
        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Resolution States</option>
            <option value="open">Open & Active</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical Severity</option>
            <option value="High">High Severity</option>
            <option value="Medium">Medium Severity</option>
            <option value="Low">Low Severity</option>
          </select>
        </div>
      </div>

      {/* Exceptions Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SkeletonCard rows={4} />
          <SkeletonCard rows={4} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {exceptions.map((exc) => (
            <div
              key={exc.id}
              className={`p-6 rounded-2xl border transition-all ${
                exc.status === 'resolved'
                  ? 'bg-slate-900/30 border-slate-800/60 opacity-70'
                  : exc.severity === 'Critical'
                  ? 'bg-slate-900/80 border-rose-500/40 shadow-xl shadow-rose-950/20'
                  : 'bg-slate-900/60 border-slate-800/80'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-white text-base">{exc.exception_code}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getSeverityBadge(exc.severity)}`}>
                        {exc.severity} • {exc.exception_type}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      Logged {new Date(exc.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <span className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase ${
                    exc.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                  }`}>
                    {exc.status}
                  </span>
                </div>
              </div>

              {/* Problem & Evidence Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">Problem Statement</span>
                  <p className="text-slate-200 leading-relaxed font-medium">{exc.problem}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Evidence & Sensor Data</span>
                  <p className="text-slate-300 leading-relaxed font-mono">{exc.evidence}</p>
                </div>
              </div>

              {/* AI Recommended Decision & Action Banner */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/40 via-slate-900 to-slate-950 border border-sky-500/30 space-y-3">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-300">Prescriptive Decision Recommendation</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {exc.recommended_decision}
                </p>

                {exc.status === 'resolved' ? (
                  <div className="pt-2 border-t border-slate-800/80 flex items-center space-x-2 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Resolution: {exc.resolution_notes}</span>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      onClick={() => handleResolve(exc.id, exc.recommended_decision)}
                      className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center space-x-2 shadow-lg shadow-sky-500/20 transition-all cursor-pointer"
                    >
                      <Zap className="w-4 h-4" />
                      <span>Apply AI Decision & Resolve</span>
                    </button>
                    {exc.order_id && (
                      <button
                        onClick={() => onNavigateTab('orders', String(exc.order_id))}
                        className="text-xs text-slate-400 hover:text-white flex items-center space-x-1"
                      >
                        <span>Inspect Linked Order</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
