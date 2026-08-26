import {
  DashboardMetrics, Product, Order, PickingTask, PackingTask,
  QCCheck, Dispatch, WarehouseException, Decision, Notification,
  ActivityLog, ReorderRecommendation, Bottleneck, AnalyticsResponse,
  SimulatorResponse, CopilotResponse, GlobalSearchResponse
} from '../types';

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api`;

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    let errorDetail = 'API request failed';
    try {
      const err = await res.json();
      errorDetail = err.detail || err.message || errorDetail;
    } catch {
      errorDetail = res.statusText;
    }
    throw new Error(errorDetail);
  }

  return res.json();
}

export const api = {
  // Dashboard
  getDashboardMetrics: () => fetchJson<DashboardMetrics>('/dashboard'),

  // Products & Inventory
  getProducts: (params?: { category?: string; status?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.category) q.append('category', params.category);
    if (params?.status) q.append('status', params.status);
    if (params?.search) q.append('search', params.search);
    return fetchJson<Product[]>(`/products?${q.toString()}`);
  },
  createProduct: (data: Partial<Product>) => fetchJson<Product>('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: Partial<Product>) => fetchJson<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adjustStock: (id: number, adjustment: number, reason: string, performed_by?: string) =>
    fetchJson<{ message: string; new_quantity: number }>(`/products/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ adjustment, reason, performed_by: performed_by || 'Inventory Lead' })
    }),
  reportDamage: (id: number, damaged_amount: number, notes: string) =>
    fetchJson<{ message: string; damaged_total: number }>(`/products/${id}/damage`, {
      method: 'POST',
      body: JSON.stringify({ damaged_amount, notes })
    }),

  // Orders
  getOrders: (params?: { status?: string; priority?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.priority) q.append('priority', params.priority);
    if (params?.search) q.append('search', params.search);
    return fetchJson<Order[]>(`/orders?${q.toString()}`);
  },
  getOrderDetail: (id: number) => fetchJson<{
    order: Order;
    items: any[];
    activity_logs: ActivityLog[];
    exceptions: WarehouseException[];
    picking_task?: PickingTask;
    packing_task?: PackingTask;
    qc_check?: QCCheck;
    dispatch?: Dispatch;
  }>(`/orders/${id}`),
  createOrder: (data: any) => fetchJson<Order>('/orders', { method: 'POST', body: JSON.stringify(data) }),
  allocateOrder: (id: number) => fetchJson<any>(`/orders/${id}/allocate`, { method: 'POST' }),
  runGlobalAllocation: () => fetchJson<any>('/allocation/run-global', { method: 'POST' }),

  // Tasks: Picking, Packing, QC, Dispatch
  getPickingTasks: (status?: string) => fetchJson<PickingTask[]>(`/picking/tasks${status ? `?status=${status}` : ''}`),
  startPickingTask: (taskId: number, pickerName?: string) =>
    fetchJson<any>(`/picking/tasks/${taskId}/start${pickerName ? `?picker_name=${encodeURIComponent(pickerName)}` : ''}`, { method: 'POST' }),
  completePickingTask: (taskId: number) => fetchJson<any>(`/picking/tasks/${taskId}/complete`, { method: 'POST' }),

  getPackingTasks: () => fetchJson<PackingTask[]>('/packing/tasks'),
  completePackingTask: (taskId: number, packagingType: string, packerName?: string) =>
    fetchJson<any>(`/packing/tasks/${taskId}/complete?packaging_type=${encodeURIComponent(packagingType)}&packer_name=${encodeURIComponent(packerName || 'Elena Rostova')}`, { method: 'POST' }),

  getQCChecks: () => fetchJson<QCCheck[]>('/qc/tasks'),
  submitQCCheck: (data: {
    order_id: number;
    sku_match: boolean;
    qty_match: boolean;
    no_damage: boolean;
    packaging_ok: boolean;
    label_verified: boolean;
    failure_reason?: string;
    inspector_name?: string;
  }) => fetchJson<any>('/qc/submit', { method: 'POST', body: JSON.stringify(data) }),

  getDispatches: () => fetchJson<Dispatch[]>('/dispatches'),
  markDispatched: (dispatchId: number, carrier: string, trackingNumber?: string) =>
    fetchJson<any>(`/dispatches/${dispatchId}/ship?carrier=${encodeURIComponent(carrier)}${trackingNumber ? `&tracking_number=${encodeURIComponent(trackingNumber)}` : ''}`, { method: 'POST' }),
  markDelivered: (dispatchId: number) => fetchJson<any>(`/dispatches/${dispatchId}/deliver`, { method: 'POST' }),

  // Exceptions & Decisions
  getExceptions: (params?: { status?: string; severity?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.severity) q.append('severity', params.severity);
    return fetchJson<WarehouseException[]>(`/exceptions?${q.toString()}`);
  },
  resolveException: (id: number, resolution_notes: string, resolved_by?: string) =>
    fetchJson<any>(`/exceptions/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution_notes, resolved_by: resolved_by || 'Operations Lead' })
    }),

  getDecisions: () => fetchJson<Decision[]>('/decisions'),
  applyDecision: (id: number) => fetchJson<any>(`/decisions/${id}/apply`, { method: 'POST' }),

  // Analytics & Simulator
  getAnalytics: () => fetchJson<AnalyticsResponse>('/analytics'),
  runSimulation: (data: {
    sku: string;
    simulated_stock: number;
    modify_demand_pct?: number;
    picker_count?: number;
    boost_priority_orders?: string[];
  }) => fetchJson<SimulatorResponse>('/simulate', { method: 'POST', body: JSON.stringify(data) }),

  // AI Copilot
  askCopilot: (question: string) => fetchJson<CopilotResponse>('/copilot/ask', { method: 'POST', body: JSON.stringify({ question }) }),

  // Notifications, Activity, Reorders, Search
  getNotifications: () => fetchJson<Notification[]>('/notifications'),
  markNotificationRead: (id: number) => fetchJson<any>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => fetchJson<any>('/notifications/read-all', { method: 'POST' }),

  getActivityLogs: () => fetchJson<ActivityLog[]>('/activity'),
  getReorders: () => fetchJson<ReorderRecommendation[]>('/reorders'),
  placeReorderPO: (recId: number) => fetchJson<any>(`/reorders/${recId}/order`, { method: 'POST' }),

  globalSearch: (query: string) => fetchJson<GlobalSearchResponse>(`/search?q=${encodeURIComponent(query)}`),

  resetDemoData: () => fetchJson<{ message: string }>('/system/reset-demo', { method: 'POST' })
};
