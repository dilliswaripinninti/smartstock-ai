export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  created_at: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  location: string;
  quantity: number;
  reserved_qty: number;
  damaged_qty: number;
  reorder_point: number;
  reorder_qty: number;
  avg_daily_demand: number;
  unit_cost: number;
  unit_price: number;
  weight_kg: number;
  available_quantity: number;
  status: 'healthy' | 'low' | 'warning' | 'critical' | 'out_of_stock';
  days_until_stockout?: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  sku: string;
  product_name: string;
  quantity_requested: number;
  quantity_allocated: number;
  quantity_picked: number;
  quantity_packed: number;
  unit_price: number;
  status: 'pending' | 'allocated' | 'partial' | 'picked' | 'packed';
}

export interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  customer_tier: 'Platinum' | 'Gold' | 'Silver' | 'Standard';
  delivery_deadline: string;
  priority_level: 'Critical' | 'High' | 'Medium' | 'Low';
  priority_score: number;
  priority_reason?: string;
  status: 'Created' | 'Prioritized' | 'Awaiting Allocation' | 'Partially Allocated' | 'Allocated' | 'Picking' | 'Packing' | 'QC' | 'Ready for Dispatch' | 'Dispatched' | 'Delivered' | 'Exception';
  shipping_address: string;
  zone_preference: string;
  total_value: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface PickingTask {
  id: number;
  order_id: number;
  picker_id?: number;
  picker_name: string;
  zone: string;
  optimized_route: string; // JSON array string
  estimated_distance_m: number;
  estimated_duration_min: number;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  started_at?: string;
  completed_at?: string;
  created_at: string;
  order_number?: string;
  customer_name?: string;
  priority_level?: string;
  items_count?: number;
}

export interface PackingTask {
  id: number;
  order_id: number;
  packer_name: string;
  packaging_type: string;
  items_verified: boolean;
  status: 'pending' | 'in_progress' | 'completed';
  started_at?: string;
  completed_at?: string;
  created_at: string;
  order_number?: string;
  customer_name?: string;
  priority_level?: string;
}

export interface QCCheck {
  id: number;
  order_id: number;
  inspector_name: string;
  sku_match: boolean;
  qty_match: boolean;
  no_damage: boolean;
  packaging_ok: boolean;
  label_verified: boolean;
  status: 'pending' | 'passed' | 'failed';
  failure_reason?: string;
  notes?: string;
  checked_at: string;
  order_number?: string;
  customer_name?: string;
}

export interface Dispatch {
  id: number;
  order_id: number;
  carrier: string;
  tracking_number?: string;
  dispatch_status: 'ready' | 'dispatched' | 'in_transit' | 'delivered';
  dispatched_at?: string;
  estimated_delivery?: string;
  actual_delivery?: string;
  created_at: string;
  order_number?: string;
  customer_name?: string;
  priority_level?: string;
}

export interface WarehouseException {
  id: number;
  exception_code: string;
  order_id?: number;
  product_id?: number;
  exception_type: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  problem: string;
  evidence: string;
  recommended_decision: string;
  resolution_notes?: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_at?: string;
  order_number?: string;
  product_sku?: string;
}

export interface Decision {
  id: number;
  decision_type: string;
  title: string;
  context_data?: string;
  reasoning: string;
  applied_by: string;
  is_applied: boolean;
  created_at: string;
  applied_at?: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  category: 'inventory' | 'order' | 'system' | 'bottleneck';
  is_read: boolean;
  action_url?: string;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  order_id?: number;
  entity_type: string;
  entity_id?: string;
  action: string;
  description: string;
  performed_by: string;
  timestamp: string;
}

export interface ReorderRecommendation {
  id: number;
  product_id: number;
  sku: string;
  product_name: string;
  current_stock: number;
  reorder_point: number;
  suggested_reorder_qty: number;
  days_until_stockout: number;
  status: 'pending' | 'ordered' | 'dismissed';
  created_at: string;
}

export interface Bottleneck {
  id: number;
  zone: string;
  stage: string;
  avg_duration_min: number;
  warehouse_avg_min: number;
  variance_pct: number;
  severity: string;
  recommendation: string;
  is_active: boolean;
  detected_at: string;
}

export interface DashboardMetrics {
  total_orders: number;
  pending_orders: number;
  allocated_orders: number;
  picking_orders: number;
  packing_orders: number;
  qc_orders: number;
  dispatched_orders: number;
  delivered_orders: number;
  low_stock_count: number;
  critical_stock_count: number;
  out_of_stock_count: number;
  open_exceptions_count: number;
  critical_exceptions_count: number;
  picking_efficiency_pct: number;
  on_time_dispatch_pct: number;
  warehouse_health_score: number;
  health_breakdown: Record<string, number>;
  ai_operational_decisions: any[];
  recent_activity: ActivityLog[];
  active_bottlenecks: Bottleneck[];
  low_stock_products: Product[];
}

export interface AnalyticsResponse {
  orders_over_time: Array<{ time: string; orders: number; fulfilled: number; exceptions: number }>;
  orders_by_status: Array<{ name: string; value: number; color: string }>;
  orders_by_priority: Array<{ tier: string; critical: number; high: number; avg_time_min: number }>;
  inventory_health_distribution: Array<{ name: string; count: number; fill: string }>;
  picking_performance_by_zone: Array<{ zone: string; avg_duration_min: number; target_min: number; picks_completed: number }>;
  exception_distribution: Array<{ type: string; count: number; percentage: number }>;
  cycle_time_by_stage: Array<{ stage: string; avg_sec: number; sla_sec: number }>;
}

export interface SimulatedOrderResult {
  order_number: string;
  priority_level: string;
  priority_score: number;
  quantity_demanded: number;
  allocated_before: number;
  allocated_after: number;
  fulfillment_status_before: string;
  fulfillment_status_after: string;
  explanation: string;
}

export interface SimulatorResponse {
  sku: string;
  actual_stock: number;
  simulated_stock: number;
  fulfillment_rate_before: number;
  fulfillment_rate_after: number;
  orders_impacted: SimulatedOrderResult[];
  decision_summary: string;
  bottleneck_impact: string;
}

export interface CopilotResponse {
  answer: string;
  sources_used: string[];
  suggested_actions: Array<{ label: string; action: string }>;
  timestamp: string;
}

export interface SearchResultItem {
  category: string;
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  url_target: string;
}

export interface GlobalSearchResponse {
  query: string;
  total_results: number;
  results: SearchResultItem[];
}
