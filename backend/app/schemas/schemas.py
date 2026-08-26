from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

# ----------------- Users -----------------
class UserBase(BaseModel):
    name: str
    email: str
    role: str
    avatar: Optional[str] = None

class UserRead(UserBase):
    id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ----------------- Products -----------------
class ProductBase(BaseModel):
    sku: str
    name: str
    category: str = "General"
    location: str = "A-01-1"
    quantity: int = 0
    reserved_qty: int = 0
    damaged_qty: int = 0
    reorder_point: int = 10
    reorder_qty: int = 50
    avg_daily_demand: float = 5.0
    unit_cost: float = 10.0
    unit_price: float = 25.0
    weight_kg: float = 0.5

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    location: Optional[str] = None
    reorder_point: Optional[int] = None
    reorder_qty: Optional[int] = None
    avg_daily_demand: Optional[float] = None
    unit_cost: Optional[float] = None
    unit_price: Optional[float] = None
    weight_kg: Optional[float] = None

class ProductStockAdjust(BaseModel):
    adjustment: int  # e.g. +10 or -5
    reason: str = "Manual cycle count adjustment"
    performed_by: str = "Inventory Lead"

class ProductReportDamage(BaseModel):
    damaged_amount: int
    notes: str = "Damaged during handling"
    performed_by: str = "Warehouse Tech"

class ProductRead(ProductBase):
    id: int
    available_quantity: int
    status: str
    days_until_stockout: Optional[float] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

# ----------------- Order Items -----------------
class OrderItemBase(BaseModel):
    product_id: int
    sku: str
    product_name: str
    quantity_requested: int
    unit_price: float = 0.0

class OrderItemCreate(OrderItemBase):
    pass

class OrderItemRead(OrderItemBase):
    id: int
    order_id: int
    quantity_allocated: int
    quantity_picked: int
    quantity_packed: int
    status: str
    model_config = ConfigDict(from_attributes=True)

# ----------------- Orders -----------------
class OrderCreate(BaseModel):
    customer_name: str
    customer_tier: str = "Standard"  # Platinum, Gold, Silver, Standard
    delivery_deadline: datetime
    shipping_address: str = "100 Logistics Blvd"
    zone_preference: str = "Zone A"
    items: List[OrderItemCreate]

class OrderRead(BaseModel):
    id: int
    order_number: str
    customer_name: str
    customer_tier: str
    delivery_deadline: datetime
    priority_level: str
    priority_score: float
    priority_reason: Optional[str] = None
    status: str
    shipping_address: str
    zone_preference: str
    total_value: float
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemRead] = []
    model_config = ConfigDict(from_attributes=True)

# ----------------- Tasks -----------------
class PickingTaskRead(BaseModel):
    id: int
    order_id: int
    picker_id: Optional[int] = None
    picker_name: str
    zone: str
    optimized_route: str
    estimated_distance_m: float
    estimated_duration_min: float
    status: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    priority_level: Optional[str] = None
    items_count: Optional[int] = None
    model_config = ConfigDict(from_attributes=True)

class PackingTaskRead(BaseModel):
    id: int
    order_id: int
    packer_name: str
    packaging_type: str
    items_verified: bool
    status: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    priority_level: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class QCCheckRead(BaseModel):
    id: int
    order_id: int
    inspector_name: str
    sku_match: bool
    qty_match: bool
    no_damage: bool
    packaging_ok: bool
    label_verified: bool
    status: str
    failure_reason: Optional[str] = None
    notes: Optional[str] = None
    checked_at: datetime
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class DispatchRead(BaseModel):
    id: int
    order_id: int
    carrier: str
    tracking_number: Optional[str] = None
    dispatch_status: str
    dispatched_at: Optional[datetime] = None
    estimated_delivery: Optional[datetime] = None
    actual_delivery: Optional[datetime] = None
    created_at: datetime
    order_number: Optional[str] = None
    customer_name: Optional[str] = None
    priority_level: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

# ----------------- Exceptions & Decisions -----------------
class WarehouseExceptionRead(BaseModel):
    id: int
    exception_code: str
    order_id: Optional[int] = None
    product_id: Optional[int] = None
    exception_type: str
    severity: str
    problem: str
    evidence: str
    recommended_decision: str
    resolution_notes: Optional[str] = None
    status: str
    created_at: datetime
    resolved_at: Optional[datetime] = None
    order_number: Optional[str] = None
    product_sku: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class ExceptionResolveRequest(BaseModel):
    resolution_notes: str = "Resolved by Operations Lead via AI recommendation"
    action_override: Optional[str] = None
    resolved_by: str = "Operations Lead"

class DecisionRead(BaseModel):
    id: int
    decision_type: str
    title: str
    context_data: Optional[str] = None
    reasoning: str
    applied_by: str
    is_applied: bool
    created_at: datetime
    applied_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

# ----------------- Notifications & Logs -----------------
class NotificationRead(BaseModel):
    id: int
    title: str
    message: str
    severity: str
    category: str
    is_read: bool
    action_url: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class ActivityLogRead(BaseModel):
    id: int
    order_id: Optional[int] = None
    entity_type: str
    entity_id: Optional[str] = None
    action: str
    description: str
    performed_by: str
    timestamp: datetime
    model_config = ConfigDict(from_attributes=True)

# ----------------- Reorder Recommendations & Bottlenecks -----------------
class ReorderRecommendationRead(BaseModel):
    id: int
    product_id: int
    sku: str
    product_name: str
    current_stock: int
    reorder_point: int
    suggested_reorder_qty: int
    days_until_stockout: float
    status: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class BottleneckRead(BaseModel):
    id: int
    zone: str
    stage: str
    avg_duration_min: float
    warehouse_avg_min: float
    variance_pct: float
    severity: str
    recommendation: str
    is_active: bool
    detected_at: datetime
    model_config = ConfigDict(from_attributes=True)

# ----------------- Dashboard & Analytics -----------------
class DashboardMetrics(BaseModel):
    total_orders: int
    pending_orders: int
    allocated_orders: int
    picking_orders: int
    packing_orders: int
    qc_orders: int
    dispatched_orders: int
    delivered_orders: int
    low_stock_count: int
    critical_stock_count: int
    out_of_stock_count: int
    open_exceptions_count: int
    critical_exceptions_count: int
    picking_efficiency_pct: float
    on_time_dispatch_pct: float
    warehouse_health_score: float
    health_breakdown: Dict[str, float]
    ai_operational_decisions: List[Dict[str, Any]]
    recent_activity: List[ActivityLogRead]
    active_bottlenecks: List[BottleneckRead]
    low_stock_products: List[ProductRead]

class AnalyticsResponse(BaseModel):
    orders_over_time: List[Dict[str, Any]]
    orders_by_status: List[Dict[str, Any]]
    orders_by_priority: List[Dict[str, Any]]
    inventory_health_distribution: List[Dict[str, Any]]
    picking_performance_by_zone: List[Dict[str, Any]]
    exception_distribution: List[Dict[str, Any]]
    cycle_time_by_stage: List[Dict[str, Any]]

# ----------------- Simulator -----------------
class SimulatorRequest(BaseModel):
    sku: str
    simulated_stock: int
    modify_demand_pct: float = 0.0  # e.g., +20% demand
    picker_count: int = 10
    boost_priority_orders: List[str] = []  # e.g. ["ORD-1048"]

class SimulatedOrderResult(BaseModel):
    order_number: str
    priority_level: str
    priority_score: float
    quantity_demanded: int
    allocated_before: int
    allocated_after: int
    fulfillment_status_before: str
    fulfillment_status_after: str
    explanation: str

class SimulatorResponse(BaseModel):
    sku: str
    actual_stock: int
    simulated_stock: int
    fulfillment_rate_before: float
    fulfillment_rate_after: float
    orders_impacted: List[SimulatedOrderResult]
    decision_summary: str
    bottleneck_impact: str

# ----------------- Copilot -----------------
class CopilotRequest(BaseModel):
    question: str

class CopilotResponse(BaseModel):
    answer: str
    sources_used: List[str]
    suggested_actions: List[Dict[str, str]]
    timestamp: datetime

# ----------------- Global Search -----------------
class SearchResultItem(BaseModel):
    category: str  # Order, Product, Exception, Decision
    id: str
    title: str
    subtitle: str
    badge: str
    url_target: str

class GlobalSearchResponse(BaseModel):
    query: str
    total_results: int
    results: List[SearchResultItem]
