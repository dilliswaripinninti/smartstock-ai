import React, { useState, useEffect } from 'react';
import {
  Boxes, Plus, Search, Filter, AlertTriangle,
  ArrowUpDown, ShieldAlert, RefreshCw, X, ShoppingCart,
  CheckCircle2, AlertOctagon, Sparkles, Layers
} from 'lucide-react';
import { Product, ReorderRecommendation } from '../types';
import { api } from '../services/api';
import { SkeletonTable } from '../components/SkeletonLoader';

interface InventoryPageProps {
  initialSku?: string;
  showToast: (type: 'success' | 'error' | 'info', title: string, message: string) => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  initialSku = '',
  showToast
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState(initialSku);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [adjustModalProduct, setAdjustModalProduct] = useState<Product | null>(null);
  const [adjustAmount, setAdjustAmount] = useState(10);
  const [adjustReason, setAdjustReason] = useState('Cycle count adjustment');

  const [damageModalProduct, setDamageModalProduct] = useState<Product | null>(null);
  const [damageAmount, setDamageAmount] = useState(1);
  const [damageNotes, setDamageNotes] = useState('Found damaged in bin');

  const [reorders, setReorders] = useState<ReorderRecommendation[]>([]);
  const [showReordersDrawer, setShowReordersDrawer] = useState(false);

  // Add Product Form
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Electronics');
  const [newLocation, setNewLocation] = useState('A-02-1');
  const [newQuantity, setNewQuantity] = useState(25);
  const [newReorderPoint, setNewReorderPoint] = useState(10);
  const [newReorderQty, setNewReorderQty] = useState(50);
  const [newDailyDemand, setNewDailyDemand] = useState(5.0);
  const [newPrice, setNewPrice] = useState(49.99);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const data = await api.getProducts({
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        search: search.trim() || undefined
      });
      setProducts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchReorders = async () => {
    try {
      const recs = await api.getReorders();
      setReorders(recs);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchReorders();
  }, [categoryFilter, statusFilter, search]);

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalProduct) return;

    try {
      const res = await api.adjustStock(adjustModalProduct.id, adjustAmount, adjustReason);
      showToast('success', 'Stock Adjusted', `${adjustModalProduct.sku} quantity is now ${res.new_quantity} units.`);
      setAdjustModalProduct(null);
      fetchProducts();
    } catch (err: any) {
      showToast('error', 'Adjustment Error', err.message);
    }
  };

  const handleReportDamage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!damageModalProduct) return;

    try {
      const res = await api.reportDamage(damageModalProduct.id, damageAmount, damageNotes);
      showToast('success', 'Damage Reported & Quarantined', `${damageAmount} units of ${damageModalProduct.sku} moved to damaged quarantine. Exception logged.`);
      setDamageModalProduct(null);
      fetchProducts();
    } catch (err: any) {
      showToast('error', 'Report Error', err.message);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createProduct({
        sku: newSku,
        name: newName,
        category: newCategory,
        location: newLocation,
        quantity: newQuantity,
        reorder_point: newReorderPoint,
        reorder_qty: newReorderQty,
        avg_daily_demand: newDailyDemand,
        unit_price: newPrice,
        unit_cost: newPrice * 0.5
      });
      showToast('success', 'SKU Created', `Product ${created.sku} added to catalog.`);
      setShowAddModal(false);
      fetchProducts();
    } catch (err: any) {
      showToast('error', 'Creation Error', err.message);
    }
  };

  const handlePlaceReorder = async (recId: number) => {
    try {
      const res = await api.placeReorderPO(recId);
      showToast('success', 'PO Dispatched', res.message);
      fetchProducts();
      fetchReorders();
    } catch (err: any) {
      showToast('error', 'PO Error', err.message);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy': return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Healthy</span>;
      case 'warning': return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">Warning</span>;
      case 'low': return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">Low Stock</span>;
      case 'critical': return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 animate-pulse">Critical</span>;
      case 'out_of_stock': return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-600/30 text-red-400 border border-red-500">Out of Stock</span>;
      default: return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-800 text-slate-300">{status}</span>;
    }
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2.5">
            <Boxes className="w-6 h-6 text-sky-400" />
            <span>Warehouse Inventory & Stockout Predictor</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">Real-time SKU balances, automated reorder calculation, and predictive stockout forecasting.</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowReordersDrawer(!showReordersDrawer)}
            className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reorder Center ({reorders.filter(r => r.status === 'pending').length})</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 shadow-lg shadow-sky-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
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
            placeholder="Search by SKU, Name, or Bin Location..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Categories</option>
            <option value="Electronics">Electronics</option>
            <option value="Industrial">Industrial</option>
            <option value="Packaging">Packaging</option>
            <option value="Health & Safety">Health & Safety</option>
            <option value="Apparel">Apparel</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Stock Statuses</option>
            <option value="healthy">Healthy</option>
            <option value="warning">Warning</option>
            <option value="low">Low Stock</option>
            <option value="critical">Critical Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      {loading ? (
        <SkeletonTable rows={8} cols={8} />
      ) : (
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3.5 px-4">SKU & Category</th>
                  <th className="py-3.5 px-4">Product Name</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Physical / Reserved</th>
                  <th className="py-3.5 px-4">Available Stock</th>
                  <th className="py-3.5 px-4">Predictive Stockout</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-sky-400">
                      <div>{p.sku}</div>
                      <span className="text-[10px] font-sans font-medium text-slate-500">{p.category}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-200 font-medium">
                      <div className="max-w-[200px] truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">${p.unit_price} • {p.weight_kg}kg</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">{p.location}</td>
                    <td className="py-3.5 px-4 font-mono">
                      <div className="text-white">{p.quantity} Total</div>
                      <div className="text-[10px] text-amber-400">-{p.reserved_qty} Res {p.damaged_qty > 0 && `| -${p.damaged_qty} Dmg`}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-base font-extrabold text-emerald-400">
                        {p.available_quantity}
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">Reorder: {p.reorder_point}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-semibold text-slate-300">
                        ~{p.days_until_stockout ?? 0} days
                      </div>
                      <span className="text-[10px] text-slate-500">Demand: {p.avg_daily_demand}/day</span>
                    </td>
                    <td className="py-3.5 px-4">{getStatusBadge(p.status)}</td>
                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      <button
                        onClick={() => {
                          setAdjustModalProduct(p);
                          setAdjustAmount(10);
                        }}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium"
                      >
                        Adjust
                      </button>
                      <button
                        onClick={() => {
                          setDamageModalProduct(p);
                          setDamageAmount(1);
                        }}
                        className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[11px] font-medium"
                      >
                        Damage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">Adjust Stock Count</h3>
                <p className="text-xs text-sky-400 font-mono">{adjustModalProduct.sku} - {adjustModalProduct.name}</p>
              </div>
              <button onClick={() => setAdjustModalProduct(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustStock} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Adjustment Delta (+/- Count)</label>
                <input
                  type="number"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono text-base focus:outline-none focus:border-sky-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Current: {adjustModalProduct.quantity} → New: {Math.max(0, adjustModalProduct.quantity + adjustAmount)} units
                </p>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Audit Reason</label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setAdjustModalProduct(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Damage Modal */}
      {damageModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-md bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-rose-400 flex items-center space-x-2">
                  <ShieldAlert className="w-5 h-5" />
                  <span>Report Damaged Goods</span>
                </h3>
                <p className="text-xs text-slate-300 font-mono mt-0.5">{damageModalProduct.sku}</p>
              </div>
              <button onClick={() => setDamageModalProduct(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportDamage} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Damaged Units to Quarantine</label>
                <input
                  type="number"
                  min={1}
                  max={damageModalProduct.available_quantity}
                  value={damageAmount}
                  onChange={(e) => setDamageAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono text-base focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Inspection Notes / Defect Details</label>
                <textarea
                  rows={3}
                  value={damageNotes}
                  onChange={(e) => setDamageNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
                Note: This action automatically generates a high-priority <strong>Damaged Item Exception</strong> and adjusts available stock balances.
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setDamageModalProduct(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold"
                >
                  Quarantine & Log Exception
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-lg bg-[#0e1424] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">Add New Product to Warehouse</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">SKU Code</label>
                  <input
                    type="text"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="e.g. SKU-501"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Industrial">Industrial</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Health & Safety">Health & Safety</option>
                    <option value="Apparel">Apparel</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Product Title / Description</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Laser Precision Distance Meter"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Bin Location</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Initial Qty</label>
                  <input
                    type="number"
                    value={newQuantity}
                    onChange={(e) => setNewQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Reorder Point</label>
                  <input
                    type="number"
                    value={newReorderPoint}
                    onChange={(e) => setNewReorderPoint(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
