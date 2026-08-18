import React, { useState, useEffect } from 'react';
import {
  Navigation, UserCheck, Play, CheckCircle2,
  Clock, MapPin, ArrowRight, Route, ShieldCheck
} from 'lucide-react';
import { PickingTask } from '../types';
import { api } from '../services/api';
import { SkeletonTable } from '../components/SkeletonLoader';

interface PickingPageProps {
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
  onNavigateTab: (tab: string, param?: string) => void;
}

export const PickingPage: React.FC<PickingPageProps> = ({
  showToast,
  onNavigateTab
}) => {
  const [tasks, setTasks] = useState<PickingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedTask, setSelectedTask] = useState<PickingTask | null>(null);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const data = await api.getPickingTasks(statusFilter !== 'All' ? statusFilter : undefined);
      setTasks(data);
      if (data.length > 0 && !selectedTask) {
        setSelectedTask(data[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [statusFilter]);

  const handleStartPicking = async (taskId: number) => {
    try {
      const res = await api.startPickingTask(taskId, 'Marcus Cole (Zone Lead)');
      showToast('success', 'Picking Wave Initiated', 'Wave pick started along optimized route.');
      fetchTasks();
    } catch (err: any) {
      showToast('error', 'Start Error', err.message);
    }
  };

  const handleCompletePicking = async (taskId: number) => {
    try {
      const res = await api.completePickingTask(taskId);
      showToast('success', 'Wave Pick Completed', 'Order items verified and queued at Packing Station.');
      fetchTasks();
    } catch (err: any) {
      showToast('error', 'Completion Error', err.message);
    }
  };

  const parseRoute = (routeStr: string): string[] => {
    try {
      return JSON.parse(routeStr);
    } catch {
      return ['A1', 'A4', 'B2', 'B7', 'C3'];
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <Navigation className="w-6 h-6 text-sky-400" />
            <span>Wave Picking & Route Optimization Engine</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Multi-location TSP heuristic path calculation for maximum picker throughput.</p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Picking Tasks</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Main Grid: Tasks List (Left) & Route Optimizer Visualizer (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tasks Table (2 cols) */}
        <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Active Wave Pick Tasks ({tasks.length})</span>
          </div>

          {loading ? (
            <SkeletonTable rows={6} cols={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase font-semibold">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Zone & Picker</th>
                    <th className="py-3 px-4">Est Distance & Time</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tasks.map((t) => {
                    const isSel = selectedTask?.id === t.id;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-sky-500/10' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-white">
                          <div>{t.order_number || `Task #${t.id}`}</div>
                          <span className="text-[10px] text-slate-400 font-sans">{t.customer_name}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-200">{t.zone}</div>
                          <div className="text-[11px] text-slate-400">{t.picker_name}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <div className="text-sky-400 font-bold">{t.estimated_distance_m}m</div>
                          <div className="text-slate-400">{t.estimated_duration_min} min wave</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                            t.status === 'in_progress' ? 'bg-sky-500/20 text-sky-400 animate-pulse' :
                            'bg-amber-500/20 text-amber-400'
                          }`}>
                            {t.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5">
                          {t.status === 'pending' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartPicking(t.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                            >
                              Start
                            </button>
                          )}
                          {t.status === 'in_progress' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCompletePicking(t.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                            >
                              Complete
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Route Optimizer Visualizer (1 col) */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Route className="w-5 h-5 text-sky-400" />
              <h3 className="font-bold text-base text-white">Route Sequence Visualizer</h3>
            </div>

            {selectedTask ? (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex justify-between text-slate-400">
                    <span>Target Order:</span>
                    <strong className="text-white font-mono">{selectedTask.order_number}</strong>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Assigned Picker:</span>
                    <strong className="text-sky-400">{selectedTask.picker_name}</strong>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Estimated Path:</span>
                    <strong className="text-emerald-400 font-mono">{selectedTask.estimated_distance_m} meters (~{selectedTask.estimated_duration_min} min)</strong>
                  </div>
                </div>

                {/* Step by step route pills */}
                <div className="space-y-2">
                  <span className="text-[11px] uppercase font-bold text-slate-400">Optimal Waypoint Sequence</span>
                  <div className="space-y-2">
                    {parseRoute(selectedTask.optimized_route).map((loc, idx) => (
                      <div key={idx} className="flex items-center space-x-3 p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                        <div className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center font-mono font-bold text-xs">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-mono font-bold text-white text-sm">Location {loc}</span>
                          <span className="text-[10px] text-slate-400 block">Zone {loc[0]} • Bay {loc.slice(1) || '01'} • Optimal Pick Bin</span>
                        </div>
                        {idx < parseRoute(selectedTask.optimized_route).length - 1 && (
                          <ArrowRight className="w-4 h-4 text-slate-600" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-10">Select a task to inspect route calculation.</p>
            )}
          </div>

          {selectedTask && selectedTask.status !== 'completed' && (
            <div className="pt-4 border-t border-slate-800">
              {selectedTask.status === 'pending' ? (
                <button
                  onClick={() => handleStartPicking(selectedTask.id)}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center justify-center space-x-2"
                >
                  <Play className="w-4 h-4" />
                  <span>Start Picking Wave</span>
                </button>
              ) : (
                <button
                  onClick={() => handleCompletePicking(selectedTask.id)}
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center justify-center space-x-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete Wave & Route to Packing</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
