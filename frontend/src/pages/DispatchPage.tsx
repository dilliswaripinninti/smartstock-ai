import React, { useState, useEffect } from 'react';
import {
  Truck, CheckCircle2, Clock, MapPin,
  ExternalLink, Package, ArrowRight, ShieldCheck
} from 'lucide-react';
import { Dispatch } from '../types';
import { api } from '../services/api';
import { SkeletonTable } from '../components/SkeletonLoader';

interface DispatchPageProps {
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
  onNavigateTab: (tab: string, param?: string) => void;
}

export const DispatchPage: React.FC<DispatchPageProps> = ({
  showToast,
  onNavigateTab
}) => {
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [carrierMap, setCarrierMap] = useState<Record<number, string>>({});

  const fetchDispatches = async () => {
    setLoading(true);
    try {
      const data = await api.getDispatches();
      setDispatches(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDispatches();
  }, []);

  const handleShip = async (dispatchId: number) => {
    const carrier = carrierMap[dispatchId] || 'FedEx Priority Freight';
    try {
      const res = await api.markDispatched(dispatchId, carrier);
      showToast('success', 'Shipment Dispatched', `Tracking ID: ${res.tracking_number} assigned with ${carrier}.`);
      fetchDispatches();
    } catch (err: any) {
      showToast('error', 'Dispatch Error', err.message);
    }
  };

  const handleDeliver = async (dispatchId: number) => {
    try {
      const res = await api.markDelivered(dispatchId);
      showToast('success', 'Proof of Delivery Recorded', res.message);
      fetchDispatches();
    } catch (err: any) {
      showToast('error', 'Delivery Error', err.message);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ready': return <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">Ready to Ship</span>;
      case 'dispatched': return <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse">In Transit</span>;
      case 'delivered': return <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Delivered</span>;
      default: return <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-slate-800 text-slate-300">{status}</span>;
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <Truck className="w-6 h-6 text-sky-400" />
            <span>Dispatch & Carrier Logistics Command</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Multi-carrier routing, barcode shipping manifests, and automated delivery confirmation.</p>
        </div>
      </div>

      {/* Dispatches Table */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Outbound Freight Queue ({dispatches.length})</span>
        </div>

        {loading ? (
          <SkeletonTable rows={6} cols={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase font-semibold">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer & SLA</th>
                  <th className="py-3 px-4">Carrier & Tracking</th>
                  <th className="py-3 px-4">Est Delivery</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Logistics Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dispatches.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-white">{d.order_number}</td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-200 font-semibold">{d.customer_name}</div>
                      <span className="text-[10px] text-slate-400 font-mono">{d.priority_level}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      {d.dispatch_status === 'ready' ? (
                        <select
                          value={carrierMap[d.id] || d.carrier}
                          onChange={(e) => setCarrierMap({ ...carrierMap, [d.id]: e.target.value })}
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-sky-400 focus:outline-none"
                        >
                          <option value="FedEx Priority Freight">FedEx Priority Freight</option>
                          <option value="DHL Express Worldwide">DHL Express Worldwide</option>
                          <option value="UPS Air Express">UPS Air Express</option>
                          <option value="Internal FastFleet">Internal FastFleet</option>
                        </select>
                      ) : (
                        <div>
                          <div className="text-white font-medium">{d.carrier}</div>
                          <span className="text-[10px] font-mono text-sky-400">{d.tracking_number}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {d.estimated_delivery ? new Date(d.estimated_delivery).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Standard SLA'}
                    </td>
                    <td className="py-3.5 px-4">{getStatusBadge(d.dispatch_status)}</td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {d.dispatch_status === 'ready' && (
                        <button
                          onClick={() => handleShip(d.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors"
                        >
                          Dispatch Shipment
                        </button>
                      )}
                      {d.dispatch_status === 'dispatched' && (
                        <button
                          onClick={() => handleDeliver(d.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                        >
                          Confirm Delivery
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
