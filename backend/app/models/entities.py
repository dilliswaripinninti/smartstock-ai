import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
)
from sqlalchemy.orm import relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    role = Column(String(50), default="manager")  # manager, picker, packer, qc_inspector, dispatcher
    avatar = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False)
    category = Column(String(100), index=True, default="General")
    location = Column(String(100), default="A-01-1")  # e.g., Zone A, Bay 01, Shelf 1
    quantity = Column(Integer, default=0, nullable=False)
    reserved_qty = Column(Integer, default=0, nullable=False)
    damaged_qty = Column(Integer, default=0, nullable=False)
    reorder_point = Column(Integer, default=10, nullable=False)
    reorder_qty = Column(Integer, default=50, nullable=False)
    avg_daily_demand = Column(Float, default=5.0, nullable=False)
    unit_cost = Column(Float, default=10.0)
    unit_price = Column(Float, default=25.0)
    weight_kg = Column(Float, default=0.5)
    status = Column(String(50), default="healthy")  # healthy, low, warning, critical, out_of_stock
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    order_items = relationship("OrderItem", back_populates="product")
    transactions = relationship("InventoryTransaction", back_populates="product")
    reorder_recommendations = relationship("ReorderRecommendation", back_populates="product")

    @property
    def available_quantity(self) -> int:
        return max(0, (self.quantity or 0) - (self.reserved_qty or 0) - (self.damaged_qty or 0))


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, index=True, nullable=False)  # e.g., ORD-1042
    customer_name = Column(String(150), nullable=False)
    customer_tier = Column(String(50), default="Standard")  # Platinum, Gold, Silver, Standard
    delivery_deadline = Column(DateTime, nullable=False)
    priority_level = Column(String(50), default="Medium")  # Critical, High, Medium, Low
    priority_score = Column(Float, default=50.0)  # 0 to 100
    priority_reason = Column(Text, nullable=True)
    status = Column(String(50), default="Created")
    # Statuses: Created, Prioritized, Awaiting Allocation, Partially Allocated, Allocated, Picking, Packing, QC, Ready for Dispatch, Dispatched, Delivered, Exception
    shipping_address = Column(String(255), default="100 Innovation Way, Logistics Park")
    zone_preference = Column(String(50), default="Zone A")
    total_value = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    picking_task = relationship("PickingTask", back_populates="order", uselist=False, cascade="all, delete-orphan")
    packing_task = relationship("PackingTask", back_populates="order", uselist=False, cascade="all, delete-orphan")
    qc_check = relationship("QCCheck", back_populates="order", uselist=False, cascade="all, delete-orphan")
    dispatch = relationship("Dispatch", back_populates="order", uselist=False, cascade="all, delete-orphan")
    exceptions = relationship("WarehouseException", back_populates="order")
    activity_logs = relationship("ActivityLog", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    sku = Column(String(50), nullable=False)
    product_name = Column(String(200), nullable=False)
    quantity_requested = Column(Integer, default=1, nullable=False)
    quantity_allocated = Column(Integer, default=0, nullable=False)
    quantity_picked = Column(Integer, default=0, nullable=False)
    quantity_packed = Column(Integer, default=0, nullable=False)
    unit_price = Column(Float, default=0.0)
    status = Column(String(50), default="pending")  # pending, allocated, partial, picked, packed

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    sku = Column(String(50), nullable=False)
    change_amount = Column(Integer, nullable=False)
    previous_qty = Column(Integer, nullable=False)
    new_qty = Column(Integer, nullable=False)
    transaction_type = Column(String(50), nullable=False)  # allocation, deallocation, pick, damage, replenishment, adjustment
    reference_id = Column(String(100), nullable=True)  # e.g., ORD-1042 or ADJ-001
    note = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="transactions")


class PickingTask(Base):
    __tablename__ = "picking_tasks"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    picker_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    picker_name = Column(String(100), default="Unassigned")
    zone = Column(String(50), default="Zone A")
    optimized_route = Column(Text, default="[]")  # JSON encoded list of locations: ["A1", "A4", "B2", "B7", "C3"]
    estimated_distance_m = Column(Float, default=120.0)
    estimated_duration_min = Column(Float, default=6.5)
    status = Column(String(50), default="pending")  # pending, in_progress, completed, cancelled
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="picking_task")


class PackingTask(Base):
    __tablename__ = "packing_tasks"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    packer_name = Column(String(100), default="Elena Rostova (Station 3)")
    packaging_type = Column(String(100), default="Standard Reinforced Box")  # Standard Reinforced Box, Padded Envelope, Fragile Foam Crate, Thermal Coolbox
    items_verified = Column(Boolean, default=False)
    status = Column(String(50), default="pending")  # pending, in_progress, completed
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="packing_task")


class QCCheck(Base):
    __tablename__ = "qc_checks"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    inspector_name = Column(String(100), default="David Vance (QC Lead)")
    sku_match = Column(Boolean, default=True)
    qty_match = Column(Boolean, default=True)
    no_damage = Column(Boolean, default=True)
    packaging_ok = Column(Boolean, default=True)
    label_verified = Column(Boolean, default=True)
    status = Column(String(50), default="passed")  # passed, failed
    failure_reason = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    checked_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="qc_check")


class Dispatch(Base):
    __tablename__ = "dispatches"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    carrier = Column(String(100), default="FedEx Priority Freight")  # FedEx Priority Freight, DHL Express Worldwide, UPS Air Express, Internal FastFleet
    tracking_number = Column(String(100), nullable=True)
    dispatch_status = Column(String(50), default="ready")  # ready, dispatched, in_transit, delivered
    dispatched_at = Column(DateTime, nullable=True)
    estimated_delivery = Column(DateTime, nullable=True)
    actual_delivery = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="dispatch")


class WarehouseException(Base):
    __tablename__ = "exceptions"

    id = Column(Integer, primary_key=True, index=True)
    exception_code = Column(String(50), unique=True, index=True, nullable=False)  # e.g., EXC-2026-042
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    exception_type = Column(String(100), nullable=False)  # Stock Shortage, Damaged Item, Missing Item, Wrong Item, Quantity Mismatch, Picking Delay, Packing Failure, QC Failure, Dispatch Delay
    severity = Column(String(50), default="Medium")  # Critical, High, Medium, Low
    problem = Column(Text, nullable=False)
    evidence = Column(Text, nullable=False)
    recommended_decision = Column(Text, nullable=False)
    resolution_notes = Column(Text, nullable=True)
    status = Column(String(50), default="open")  # open, investigating, resolved, dismissed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)

    order = relationship("Order", back_populates="exceptions")


class Decision(Base):
    __tablename__ = "decisions"

    id = Column(Integer, primary_key=True, index=True)
    decision_type = Column(String(100), nullable=False)  # allocation_override, shortage_resolution, picker_reassignment, carrier_reroute, reorder_trigger
    title = Column(String(200), nullable=False)
    context_data = Column(Text, nullable=True)  # JSON formatted context
    reasoning = Column(Text, nullable=False)
    applied_by = Column(String(100), default="SmartStock AI Engine")
    is_applied = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    applied_at = Column(DateTime, nullable=True)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(50), default="info")  # critical, warning, info, success
    category = Column(String(50), default="system")  # inventory, order, system, bottleneck
    is_read = Column(Boolean, default=False)
    action_url = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True)
    entity_type = Column(String(50), default="Order")  # Order, Product, Task, Exception, Decision
    entity_id = Column(String(50), nullable=True)
    action = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    performed_by = Column(String(100), default="System")
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="activity_logs")


class ReorderRecommendation(Base):
    __tablename__ = "reorder_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    sku = Column(String(50), nullable=False)
    product_name = Column(String(200), nullable=False)
    current_stock = Column(Integer, nullable=False)
    reorder_point = Column(Integer, nullable=False)
    suggested_reorder_qty = Column(Integer, nullable=False)
    days_until_stockout = Column(Float, nullable=False)
    status = Column(String(50), default="pending")  # pending, ordered, dismissed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="reorder_recommendations")


class Bottleneck(Base):
    __tablename__ = "bottlenecks"

    id = Column(Integer, primary_key=True, index=True)
    zone = Column(String(50), nullable=False)  # e.g., Zone B
    stage = Column(String(50), nullable=False)  # Picking, Packing, QC, Dispatch
    avg_duration_min = Column(Float, nullable=False)
    warehouse_avg_min = Column(Float, nullable=False)
    variance_pct = Column(Float, nullable=False)
    severity = Column(String(50), default="Medium")  # High, Medium, Low
    recommendation = Column(Text, nullable=False)
    is_active = Column(Boolean, default=True)
    detected_at = Column(DateTime, default=datetime.datetime.utcnow)
