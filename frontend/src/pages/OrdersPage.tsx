import React, { useState, useEffect } from 'react';
import {
  ShoppingCart, Filter, Search, Plus, Eye,
  GitMerge, Clock, CheckCircle2, AlertOctagon,
  ArrowRight, X, Sparkles, ChevronRight, Package
} from 'lucide-react';
import { Order, OrderItem, Product } from '../types';
import { api } from '../services/api';
import { SkeletonTable } from '../components/SkeletonLoader';

interface OrdersPageProps {
  initialSearch?: string;
  onNavigateTab: (tab: string, param?: string) => void;
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({
  initialSearch = '',
  onNavigateTab,
  showToast
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [search, setSearch] = useState(initialSearch);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [productsList, setProductsList] = useState<Product[]>([]);

  // Create Order Form State
  const [customerName, setCustomerName] = useState('');
  const [customerTier, setCustomerTier] = useState('Standard');
  const [deadlineHours, setDeadlineHours] = useState(24);
  const [zonePref, setZonePref] = useState('Zone A');
  const [selectedSku, setSelectedSku] = useState('');
  const [selectedQty, setSelectedQty] = useState(5);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await api.getOrders({
        status: statusFilter !== 'All' ? statusFilter : undefined,
        priority: priorityFilter !== 'All' ? priorityFilter : undefined,
        search: search.trim() || undefined
      });
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter, priorityFilter, search]);

  useEffect(() => {
    api.getProducts().then(setProductsList).catch(console.error);
  }, []);

  const openOrderDetail = async (orderId: number) => {
    setDetailLoading(true);
    try {
      const detail = await api.getOrderDetail(orderId);
      setSelectedOrder(detail);
    } catch (err) {
      showToast('error', 'Error', 'Failed to fetch order details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAllocateOrder = async (orderId: number) => {
    try {
      const res = await api.allocateOrder(orderId);
      showToast('success', 'Allocation Engine Executed', `Order ${res.order_number} processed: Status is now ${res.status}.`);
      fetchOrders();
      if (selectedOrder && selectedOrder.order.id === orderId) {
        openOrderDetail(orderId);
      }
    } catch (err: any) {
      showToast('error', 'Allocation Failed', err.message);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !selectedSku) {
      showToast('error', 'Validation Error', 'Please select customer name and product SKU.');
      return;
    }

    const prod = productsList.find(p => p.sku === selectedSku);
    if (!prod) return;

    const deadline = new Date(Date.now() + deadlineHours * 3600 * 1000).toISOString();

    try {
      const newOrder = await api.createOrder({
        customer_name: customerName,
        customer_tier: customerTier,
        delivery_deadline: deadline,
        zone_preference: zonePref,
        items: [
          {
            product_id: prod.id,
            sku: prod.sku,
            product_name: prod.name,
            quantity_requested: selectedQty,
            unit_price: prod.unit_price
          }
        ]
      });

      showToast('success', 'Order Created', `Order ${newOrder.order_number} created with Priority Score ${newOrder.priority_score} (${newOrder.priority_level}).`);
      setShowCreateModal(false);
      setCustomerName('');
      fetchOrders();
    } catch (err: any) {
      showToast('error', 'Creation Error', err.message);
    }
  };

  const getPriorityBadgeClass = (level: string) => {
    switch (level) {
      case 'Critical': return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      case 'High': return 'bg-orange-500/20 text-orange-400 border-orange-500/40';
      case 'Medium': return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
      default: return 'bg-slate-700/40 text-slate-300 border-slate-600';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Allocated':
      case 'Dispatched':
      case 'Delivered': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'Picking':
      case 'Packing':
      case 'QC':
      case 'Ready for Dispatch': return 'bg-sky-500/20 text-sky-400 border-sky-500/30';
      case 'Partially Allocated':
      case 'Awaiting Allocation': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'Exception': return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      default: return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <ShoppingCart className="w-6 h-6 text-sky-400" />
            <span>Order Fulfillment Pipeline</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Multi-tier priority scheduling, deterministic scoring, and real-time inventory allocation.</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => handleAllocateOrder(orders.find(o => o.order_number === 'ORD-1042')?.id || orders[0]?.id)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5 shadow-lg shadow-sky-500/20 transition-all cursor-pointer"
          >
            <GitMerge className="w-4 h-4" />
            <span>Smart Allocate #1042</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Order # or Customer..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Fulfillment Statuses</option>
            <option value="Created">Created</option>
            <option value="Prioritized">Prioritized</option>
            <option value="Awaiting Allocation">Awaiting Allocation</option>
            <option value="Partially Allocated">Partially Allocated</option>
            <option value="Allocated">Allocated</option>
            <option value="Picking">Picking</option>
            <option value="Packing">Packing</option>
            <option value="QC">QC</option>
            <option value="Ready for Dispatch">Ready for Dispatch</option>
            <option value="Dispatched">Dispatched</option>
            <option value="Delivered">Delivered</option>
            <option value="Exception">Exception</option>
          </select>
        </div>

        <div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Priority Tiers</option>
            <option value="Critical">Critical (90-100)</option>
            <option value="High">High (70-89)</option>
            <option value="Medium">Medium (40-69)</option>
            <option value="Low">Low (0-39)</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      {loading ? (
        <SkeletonTable rows={8} cols={7} />
      ) : (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3.5 px-4">Order & SLA</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Priority Score</th>
                  <th className="py-3.5 px-4">Items / SKUs</th>
                  <th className="py-3.5 px-4">Delivery Deadline</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-white">
                      <div className="flex items-center space-x-2">
                        <span>{o.order_number}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded font-mono bg-slate-800 text-slate-400 border border-slate-700">
                          {o.customer_tier}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 font-medium">{o.customer_name}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getPriorityBadgeClass(o.priority_level)}`}>
                          {o.priority_score} • {o.priority_level}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">
                      {o.items?.length || 1} SKU (s)
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {new Date(o.delivery_deadline).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${getStatusBadgeClass(o.status)}`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {['Created', 'Prioritized', 'Awaiting Allocation', 'Partially Allocated'].includes(o.status) && (
                        <button
                          onClick={() => handleAllocateOrder(o.id)}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 border border-sky-500/30 text-xs font-semibold transition-colors"
                        >
                          Allocate
                        </button>
                      )}
                      <button
                        onClick={() => openOrderDetail(o.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Detail Modal / Slide-out */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-3xl bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
              <div className="flex items-center space-x-3">
                <span className="text-lg font-bold text-white">{selectedOrder.order.order_number}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getPriorityBadgeClass(selectedOrder.order.priority_level)}`}>
                  Score: {selectedOrder.order.priority_score} ({selectedOrder.order.priority_level})
                </span>
                <span className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${getStatusBadgeClass(selectedOrder.order.status)}`}>
                  {selectedOrder.order.status}
                </span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Customer & Delivery Context */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Customer</span>
                  <p className="text-sm font-semibold text-white mt-0.5">{selectedOrder.order.customer_name}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Tier SLA</span>
                  <p className="text-sm font-semibold text-sky-400 mt-0.5">{selectedOrder.order.customer_tier}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Zone Preference</span>
                  <p className="text-sm font-semibold text-slate-300 mt-0.5">{selectedOrder.order.zone_preference}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-semibold">Total Value</span>
                  <p className="text-sm font-mono font-semibold text-emerald-400 mt-0.5">${selectedOrder.order.total_value?.toFixed(2)}</p>
                </div>
              </div>

              {/* Priority Engine Explanation */}
              <div className="p-4 rounded-xl bg-sky-500/5 border border-sky-500/20 space-y-1.5">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-300">Deterministic Priority Reasoning</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-mono">
                  {selectedOrder.order.priority_reason || 'Score calculated based on delivery deadline urgency, customer tier SLA, queue age, and stock availability.'}
                </p>
              </div>

              {/* Order Items Table */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Order Items & Allocation Status</h4>
                <div className="rounded-xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase font-semibold">
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">Product Name</th>
                        <th className="py-2.5 px-3">Demanded</th>
                        <th className="py-2.5 px-3">Allocated</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
                      {selectedOrder.items?.map((item: OrderItem) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3 font-mono text-sky-400 font-bold">{item.sku}</td>
                          <td className="py-2.5 px-3 text-slate-200">{item.product_name}</td>
                          <td className="py-2.5 px-3 font-mono text-white">{item.quantity_requested}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">{item.quantity_allocated}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Linked Exceptions */}
              {selectedOrder.exceptions?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-400">Active Operational Exceptions</h4>
                  {selectedOrder.exceptions.map((exc: any) => (
                    <div key={exc.id} className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-rose-400">{exc.exception_code} • {exc.exception_type}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400">{exc.severity}</span>
                      </div>
                      <p className="text-xs text-slate-300">{exc.problem}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Activity History Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Order Audit History</h4>
                <div className="space-y-2">
                  {selectedOrder.activity_logs?.map((log: any) => (
                    <div key={log.id} className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/80 text-xs flex items-start justify-between">
                      <div>
                        <span className="font-semibold text-slate-200">{log.action}</span>
                        <p className="text-slate-400 mt-0.5">{log.description}</p>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono flex-shrink-0 ml-4">
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end space-x-3">
              {['Created', 'Prioritized', 'Awaiting Allocation', 'Partially Allocated'].includes(selectedOrder.order.status) && (
                <button
                  onClick={() => handleAllocateOrder(selectedOrder.order.id)}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  Run Smart Allocation
                </button>
              )}
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Order Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-lg bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
              <h3 className="font-bold text-base text-white">Create Warehouse Order</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Customer / Organization Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Cyberdyne Robotics Group"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Customer SLA Tier</label>
                  <select
                    value={customerTier}
                    onChange={(e) => setCustomerTier(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="Platinum">Platinum (Enterprise VIP)</option>
                    <option value="Gold">Gold Tier</option>
                    <option value="Silver">Silver Tier</option>
                    <option value="Standard">Standard Tier</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Delivery SLA</label>
                  <select
                    value={deadlineHours}
                    onChange={(e) => setDeadlineHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value={4}>4 Hours (Emergency Same-Day)</option>
                    <option value={8}>8 Hours (Today Delivery)</option>
                    <option value={24}>24 Hours (Next Day)</option>
                    <option value={48}>48 Hours (2-Day Standard)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-400 font-semibold mb-1">Product SKU</label>
                  <select
                    value={selectedSku}
                    onChange={(e) => setSelectedSku(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="">Select SKU...</option>
                    {productsList.map((p) => (
                      <option key={p.id} value={p.sku}>
                        {p.sku} - {p.name} (Stock: {p.available_quantity})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Units</label>
                  <input
                    type="number"
                    min={1}
                    value={selectedQty}
                    onChange={(e) => setSelectedQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold shadow-lg shadow-sky-500/20"
                >
                  Calculate Priority & Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
