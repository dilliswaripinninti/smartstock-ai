import React, { useState, useEffect } from 'react';
import {
  PackageCheck, ShieldCheck, CheckSquare, Square,
  CheckCircle2, AlertOctagon, Box, ArrowRight,
  Sparkles, X
} from 'lucide-react';
import { PackingTask, QCCheck } from '../types';
import { api } from '../services/api';
import { SkeletonTable } from '../components/SkeletonLoader';

interface PackingQCPageProps {
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
  onNavigateTab: (tab: string, param?: string) => void;
}

export const PackingQCPage: React.FC<PackingQCPageProps> = ({
  showToast,
  onNavigateTab
}) => {
  const [activeTab, setActiveTab] = useState<'packing' | 'qc'>('packing');
  const [packingTasks, setPackingTasks] = useState<PackingTask[]>([]);
  const [qcChecks, setQcChecks] = useState<QCCheck[]>([]);
  const [loading, setLoading] = useState(true);

  // Active QC Check Modal
  const [activeQCOrder, setActiveQCOrder] = useState<any>(null);
  const [skuMatch, setSkuMatch] = useState(true);
  const [qtyMatch, setQtyMatch] = useState(true);
  const [noDamage, setNoDamage] = useState(true);
  const [packagingOk, setPackagingOk] = useState(true);
  const [labelVerified, setLabelVerified] = useState(true);
  const [failureReason, setFailureReason] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [pData, qData] = await Promise.all([
        api.getPackingTasks(),
        api.getQCChecks()
      ]);
      setPackingTasks(pData);
      setQcChecks(qData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCompletePacking = async (taskId: number) => {
    try {
      const res = await api.completePackingTask(taskId, 'Standard Reinforced Box', 'Elena Rostova (Station 3)');
      showToast('success', 'Packing Verified', 'Order packed and automatically advanced to Quality Control.');
      loadData();
    } catch (err: any) {
      showToast('error', 'Packing Error', err.message);
    }
  };

  const handleSubmitQC = async () => {
    if (!activeQCOrder) return;

    try {
      const res = await api.submitQCCheck({
        order_id: activeQCOrder.order_id || activeQCOrder.id,
        sku_match: skuMatch,
        qty_match: qtyMatch,
        no_damage: noDamage,
        packaging_ok: packagingOk,
        label_verified: labelVerified,
        failure_reason: failureReason || undefined,
        inspector_name: 'David Vance (QC Lead)'
      });

      if (res.status === 'passed') {
        showToast('success', 'QC PASSED', `Order ${activeQCOrder.order_number} passed all 5 gates. Ready for Dispatch.`);
      } else {
        showToast('error', 'QC FAILED', `Order ${activeQCOrder.order_number} quarantined. Exception automatically created.`);
      }

      setActiveQCOrder(null);
      loadData();
    } catch (err: any) {
      showToast('error', 'QC Submission Error', err.message);
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <PackageCheck className="w-6 h-6 text-sky-400" />
            <span>Packing & Quality Control Verification</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Order item verification, custom packaging selection, and rigorous 5-point QC gate checks.</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            onClick={() => setActiveTab('packing')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'packing'
                ? 'bg-sky-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Packing Station ({packingTasks.filter(p => p.status !== 'completed').length})
          </button>
          <button
            onClick={() => setActiveTab('qc')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'qc'
                ? 'bg-sky-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            5-Point QC Station ({qcChecks.filter(q => q.status === 'pending').length})
          </button>
        </div>
      </div>

      {/* Content based on Active Tab */}
      {activeTab === 'packing' ? (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Orders Waiting for Packing</span>
          </div>

          {loading ? (
            <SkeletonTable rows={5} cols={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase font-semibold">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Assigned Packer</th>
                    <th className="py-3 px-4">Packaging Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {packingTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-white">{task.order_number}</td>
                      <td className="py-3.5 px-4 text-slate-300">{task.customer_name}</td>
                      <td className="py-3.5 px-4 text-slate-300">{task.packer_name}</td>
                      <td className="py-3.5 px-4 text-sky-400 font-medium">{task.packaging_type}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          task.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {task.status !== 'completed' && (
                          <button
                            onClick={() => handleCompletePacking(task.id)}
                            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                          >
                            Verify & Pack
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
      ) : (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">5-Point QC Inspections</span>
          </div>

          {loading ? (
            <SkeletonTable rows={5} cols={5} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase font-semibold">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Inspector</th>
                    <th className="py-3 px-4">5-Point Check Status</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {qcChecks.map((qc) => (
                    <tr key={qc.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-white">{qc.order_number}</td>
                      <td className="py-3.5 px-4 text-slate-300">{qc.inspector_name}</td>
                      <td className="py-3.5 px-4 text-slate-300">
                        <div className="flex space-x-1">
                          {[qc.sku_match, qc.qty_match, qc.no_damage, qc.packaging_ok, qc.label_verified].map((val, i) => (
                            <span key={i} className={`w-2 h-2 rounded-full ${val ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          qc.status === 'passed' ? 'bg-emerald-500/20 text-emerald-400' :
                          qc.status === 'failed' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {qc.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setActiveQCOrder(qc);
                            setSkuMatch(true);
                            setQtyMatch(true);
                            setNoDamage(true);
                            setPackagingOk(true);
                            setLabelVerified(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 border border-sky-500/30 text-xs font-semibold"
                        >
                          Run QC Inspection
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Interactive 5-Point QC Checklist Modal */}
      {activeQCOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-lg bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">5-Point Quality Control Gate</h3>
                <p className="text-xs text-sky-400 font-mono">Order {activeQCOrder.order_number}</p>
              </div>
              <button onClick={() => setActiveQCOrder(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Gate 1 */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700">
                <div>
                  <span className="font-bold text-white block">1. Correct SKU Verification</span>
                  <span className="text-slate-400">Barcode scanner confirms matching SKUs in pack.</span>
                </div>
                <input
                  type="checkbox"
                  checked={skuMatch}
                  onChange={(e) => setSkuMatch(e.target.checked)}
                  className="w-5 h-5 rounded text-sky-500"
                />
              </label>

              {/* Gate 2 */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700">
                <div>
                  <span className="font-bold text-white block">2. Exact Quantity Match</span>
                  <span className="text-slate-400">Physical count matches order allocation perfectly.</span>
                </div>
                <input
                  type="checkbox"
                  checked={qtyMatch}
                  onChange={(e) => setQtyMatch(e.target.checked)}
                  className="w-5 h-5 rounded text-sky-500"
                />
              </label>

              {/* Gate 3 */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700">
                <div>
                  <span className="font-bold text-white block">3. Zero Physical Damage</span>
                  <span className="text-slate-400">No dents, tears, sensor cracks, or seal breaks.</span>
                </div>
                <input
                  type="checkbox"
                  checked={noDamage}
                  onChange={(e) => setNoDamage(e.target.checked)}
                  className="w-5 h-5 rounded text-sky-500"
                />
              </label>

              {/* Gate 4 */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700">
                <div>
                  <span className="font-bold text-white block">4. Packaging & Cushioning Standard</span>
                  <span className="text-slate-400">Proper tape seal and protective bubble wrap applied.</span>
                </div>
                <input
                  type="checkbox"
                  checked={packagingOk}
                  onChange={(e) => setPackagingOk(e.target.checked)}
                  className="w-5 h-5 rounded text-sky-500"
                />
              </label>

              {/* Gate 5 */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700">
                <div>
                  <span className="font-bold text-white block">5. Carrier Shipping Label Verified</span>
                  <span className="text-slate-400">Scannable 2D shipping label with delivery routing code.</span>
                </div>
                <input
                  type="checkbox"
                  checked={labelVerified}
                  onChange={(e) => setLabelVerified(e.target.checked)}
                  className="w-5 h-5 rounded text-sky-500"
                />
              </label>

              {(!skuMatch || !qtyMatch || !noDamage || !packagingOk || !labelVerified) && (
                <div>
                  <label className="block text-rose-400 font-semibold mb-1">Reason for QC Failure</label>
                  <input
                    type="text"
                    value={failureReason}
                    onChange={(e) => setFailureReason(e.target.value)}
                    placeholder="e.g. Scuffed outer seal on SKU-101"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-rose-500/50 text-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setActiveQCOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitQC}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-slate-950 ${
                  skuMatch && qtyMatch && noDamage && packagingOk && labelVerified
                    ? 'bg-emerald-400 hover:bg-emerald-300'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                {skuMatch && qtyMatch && noDamage && packagingOk && labelVerified
                  ? 'Pass QC & Route to Dispatch'
                  : 'Fail QC & Quarantine Order'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
