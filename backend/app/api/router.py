import datetime
import json
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, desc

from app.database import get_db
from app.models.entities import (
    Product, Order, OrderItem, InventoryTransaction,
    PickingTask, PackingTask, QCCheck, Dispatch,
    WarehouseException, Decision, Notification, ActivityLog,
    ReorderRecommendation, Bottleneck, User
)
from app.schemas.schemas import (
    ProductRead, ProductCreate, ProductUpdate, ProductStockAdjust, ProductReportDamage,
    OrderRead, OrderCreate, OrderItemRead, PickingTaskRead, PackingTaskRead, QCCheckRead, DispatchRead,
    WarehouseExceptionRead, ExceptionResolveRequest, DecisionRead,
    NotificationRead, ActivityLogRead, ReorderRecommendationRead, BottleneckRead,
    DashboardMetrics, AnalyticsResponse, SimulatorRequest, SimulatorResponse,
    CopilotRequest, CopilotResponse, GlobalSearchResponse, SearchResultItem
)
from app.services.priority_engine import calculate_order_priority
from app.services.allocation_engine import allocate_order_smartly, run_global_allocation_solver
from app.services.reorder_engine import calculate_product_health_and_stockout, run_reorder_check
from app.services.picking_engine import optimize_picking_route, assign_picker_and_start, complete_picking_task
from app.services.exception_engine import create_warehouse_exception, resolve_warehouse_exception
from app.services.bottleneck_engine import analyze_warehouse_bottlenecks
from app.services.simulator import run_what_if_simulation
from app.services.copilot_service import ask_smartstock_copilot
from app.services.seed import reset_and_reseed_database

api_router = APIRouter()

# ==========================================
# 1. DASHBOARD & KPIs
# ==========================================
@api_router.get("/dashboard", response_model=DashboardMetrics)
def get_dashboard_metrics(db: Session = Depends(get_db)):
    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.status.in_(["Created", "Prioritized", "Awaiting Allocation"])).count()
    allocated_orders = db.query(Order).filter(Order.status == "Allocated").count()
    picking_orders = db.query(Order).filter(Order.status == "Picking").count()
    packing_orders = db.query(Order).filter(Order.status == "Packing").count()
    qc_orders = db.query(Order).filter(Order.status == "QC").count()
    dispatched_orders = db.query(Order).filter(Order.status == "Dispatched").count()
    delivered_orders = db.query(Order).filter(Order.status == "Delivered").count()

    # Product metrics
    products = db.query(Product).all()
    low_stock = 0
    critical_stock = 0
    out_of_stock = 0
    low_stock_prods = []

    for p in products:
        calc = calculate_product_health_and_stockout(p)
        p.status = calc["status"]
        if calc["status"] == "out_of_stock":
            out_of_stock += 1
            low_stock_prods.append(p)
        elif calc["status"] == "critical":
            critical_stock += 1
            low_stock_prods.append(p)
        elif calc["status"] == "low":
            low_stock += 1
            low_stock_prods.append(p)

    # Exceptions
    open_exceptions = db.query(WarehouseException).filter(WarehouseException.status == "open").count()
    critical_exceptions = db.query(WarehouseException).filter(
        WarehouseException.status == "open",
        WarehouseException.severity == "Critical"
    ).count()

    # Calculations for Efficiency & Health Score
    picking_eff = 94.2  # % on-schedule wave picks
    on_time_disp = 96.8  # % on-time dispatch rate

    # Warehouse Health Score (Category weighted calculation)
    inv_health_pct = max(0.0, 100.0 - ((critical_stock * 8.0 + low_stock * 3.0 + out_of_stock * 15.0) / max(1, len(products)) * 10.0))
    fulfillment_pct = max(0.0, 100.0 - (pending_orders * 4.0))
    exception_penalty = max(0.0, 100.0 - (open_exceptions * 7.5))
    
    health_score = round((inv_health_pct * 0.30) + (fulfillment_pct * 0.25) + (picking_eff * 0.20) + (on_time_disp * 0.15) + (exception_penalty * 0.10), 1)
    health_score = max(50.0, min(99.0, health_score))

    health_breakdown = {
        "inventory_health": round(inv_health_pct, 1),
        "order_fulfillment": round(fulfillment_pct, 1),
        "picking_efficiency": round(picking_eff, 1),
        "dispatch_performance": round(on_time_disp, 1),
        "exception_resilience": round(exception_penalty, 1)
    }

    # AI Operational Decisions
    decisions = db.query(Decision).order_by(desc(Decision.created_at)).limit(5).all()
    ai_decisions_list = []
    for d in decisions:
        ai_decisions_list.append({
            "id": d.id,
            "decision_type": d.decision_type,
            "title": d.title,
            "reasoning": d.reasoning,
            "is_applied": d.is_applied,
            "created_at": d.created_at.isoformat() if d.created_at else "",
            "context": json.loads(d.context_data) if d.context_data and d.context_data.startswith("{") else d.context_data
        })

    # Recent Activity
    activity = db.query(ActivityLog).order_by(desc(ActivityLog.timestamp)).limit(10).all()
    
    # Bottlenecks
    bottlenecks = analyze_warehouse_bottlenecks(db)

    # Format low stock products for schema
    p_reads = []
    for lp in low_stock_prods[:6]:
        calc = calculate_product_health_and_stockout(lp)
        p_reads.append(ProductRead(
            id=lp.id,
            sku=lp.sku,
            name=lp.name,
            category=lp.category,
            location=lp.location,
            quantity=lp.quantity,
            reserved_qty=lp.reserved_qty,
            damaged_qty=lp.damaged_qty,
            reorder_point=lp.reorder_point,
            reorder_qty=lp.reorder_qty,
            avg_daily_demand=lp.avg_daily_demand,
            unit_cost=lp.unit_cost,
            unit_price=lp.unit_price,
            weight_kg=lp.weight_kg,
            available_quantity=calc["available_quantity"],
            status=calc["status"],
            days_until_stockout=calc["days_until_stockout"],
            created_at=lp.created_at,
            updated_at=lp.updated_at
        ))

    return DashboardMetrics(
        total_orders=total_orders,
        pending_orders=pending_orders,
        allocated_orders=allocated_orders,
        picking_orders=picking_orders,
        packing_orders=packing_orders,
        qc_orders=qc_orders,
        dispatched_orders=dispatched_orders,
        delivered_orders=delivered_orders,
        low_stock_count=low_stock,
        critical_stock_count=critical_stock,
        out_of_stock_count=out_of_stock,
        open_exceptions_count=open_exceptions,
        critical_exceptions_count=critical_exceptions,
        picking_efficiency_pct=picking_eff,
        on_time_dispatch_pct=on_time_disp,
        warehouse_health_score=health_score,
        health_breakdown=health_breakdown,
        ai_operational_decisions=ai_decisions_list,
        recent_activity=[ActivityLogRead.model_validate(a) for a in activity],
        active_bottlenecks=[BottleneckRead.model_validate(b) for b in bottlenecks],
        low_stock_products=p_reads
    )

# ==========================================
# 2. PRODUCTS & INVENTORY
# ==========================================
@api_router.get("/products", response_model=List[ProductRead])
def list_products(
    category: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Product)
    if category and category != "All":
        query = query.filter(Product.category == category)
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(or_(Product.sku.ilike(search_pattern), Product.name.ilike(search_pattern), Product.location.ilike(search_pattern)))

    products = query.order_by(Product.sku).all()
    results = []
    for p in products:
        calc = calculate_product_health_and_stockout(p)
        p.status = calc["status"]
        if status and status != "All" and p.status != status.lower():
            continue
        results.append(ProductRead(
            id=p.id,
            sku=p.sku,
            name=p.name,
            category=p.category,
            location=p.location,
            quantity=p.quantity,
            reserved_qty=p.reserved_qty,
            damaged_qty=p.damaged_qty,
            reorder_point=p.reorder_point,
            reorder_qty=p.reorder_qty,
            avg_daily_demand=p.avg_daily_demand,
            unit_cost=p.unit_cost,
            unit_price=p.unit_price,
            weight_kg=p.weight_kg,
            available_quantity=calc["available_quantity"],
            status=calc["status"],
            days_until_stockout=calc["days_until_stockout"],
            created_at=p.created_at,
            updated_at=p.updated_at
        ))
    return results

@api_router.post("/products", response_model=ProductRead)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    existing = db.query(Product).filter(Product.sku == payload.sku).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product with this SKU already exists")

    product = Product(**payload.dict())
    calc = calculate_product_health_and_stockout(product)
    product.status = calc["status"]
    db.add(product)
    db.flush()

    # Log
    log = ActivityLog(
        entity_type="Product",
        entity_id=product.sku,
        action="Product Added",
        description=f"Created product {product.sku} ({product.name}) with initial stock of {product.quantity}.",
        performed_by="Inventory Lead"
    )
    db.add(log)
    db.commit()
    db.refresh(product)

    return ProductRead(
        id=product.id,
        sku=product.sku,
        name=product.name,
        category=product.category,
        location=product.location,
        quantity=product.quantity,
        reserved_qty=product.reserved_qty,
        damaged_qty=product.damaged_qty,
        reorder_point=product.reorder_point,
        reorder_qty=product.reorder_qty,
        avg_daily_demand=product.avg_daily_demand,
        unit_cost=product.unit_cost,
        unit_price=product.unit_price,
        weight_kg=product.weight_kg,
        available_quantity=product.available_quantity,
        status=product.status,
        days_until_stockout=calc["days_until_stockout"],
        created_at=product.created_at,
        updated_at=product.updated_at
    )

@api_router.put("/products/{product_id}", response_model=ProductRead)
def update_product(product_id: int, payload: ProductUpdate, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    update_data = payload.dict(exclude_unset=True)
    for k, v in update_data.items():
        setattr(product, k, v)

    calc = calculate_product_health_and_stockout(product)
    product.status = calc["status"]
    db.commit()
    db.refresh(product)

    return ProductRead(
        id=product.id,
        sku=product.sku,
        name=product.name,
        category=product.category,
        location=product.location,
        quantity=product.quantity,
        reserved_qty=product.reserved_qty,
        damaged_qty=product.damaged_qty,
        reorder_point=product.reorder_point,
        reorder_qty=product.reorder_qty,
        avg_daily_demand=product.avg_daily_demand,
        unit_cost=product.unit_cost,
        unit_price=product.unit_price,
        weight_kg=product.weight_kg,
        available_quantity=product.available_quantity,
        status=product.status,
        days_until_stockout=calc["days_until_stockout"],
        created_at=product.created_at,
        updated_at=product.updated_at
    )

@api_router.post("/products/{product_id}/adjust")
def adjust_product_stock(product_id: int, payload: ProductStockAdjust, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    prev_qty = product.quantity
    product.quantity = max(0, product.quantity + payload.adjustment)

    # Record Transaction
    txn = InventoryTransaction(
        product_id=product.id,
        sku=product.sku,
        change_amount=payload.adjustment,
        previous_qty=prev_qty,
        new_qty=product.quantity,
        transaction_type="adjustment",
        note=payload.reason
    )
    db.add(txn)

    # Activity Log
    log = ActivityLog(
        entity_type="Product",
        entity_id=product.sku,
        action="Stock Adjusted",
        description=f"Stock adjusted by {payload.adjustment:+d} units (New Total: {product.quantity}). Reason: {payload.reason}.",
        performed_by=payload.performed_by
    )
    db.add(log)

    calc = calculate_product_health_and_stockout(product)
    product.status = calc["status"]

    db.commit()
    return {"message": "Stock adjusted successfully", "sku": product.sku, "new_quantity": product.quantity, "status": product.status}

@api_router.post("/products/{product_id}/damage")
def report_damaged_product(product_id: int, payload: ProductReportDamage, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    prev_dam = product.damaged_qty
    product.damaged_qty = product.damaged_qty + payload.damaged_amount

    # Record Transaction
    txn = InventoryTransaction(
        product_id=product.id,
        sku=product.sku,
        change_amount=-payload.damaged_amount,
        previous_qty=product.quantity,
        new_qty=product.quantity,
        transaction_type="damage",
        note=f"Damaged goods quarantine: {payload.notes}"
    )
    db.add(txn)

    # Create Exception
    create_warehouse_exception(
        db=db,
        exception_type="Damaged Item",
        severity="High" if payload.damaged_amount >= 3 else "Medium",
        problem=f"{payload.damaged_amount} units of {product.sku} ({product.name}) flagged as damaged.",
        evidence=f"Quarantine log: {payload.notes}. Damaged quantity updated from {prev_dam} to {product.damaged_qty}.",
        recommended_decision=f"Quarantine in Damaged Bay. Submit RMA claim to vendor and replenish {payload.damaged_amount} units.",
        product_id=product.id
    )

    calc = calculate_product_health_and_stockout(product)
    product.status = calc["status"]

    db.commit()
    return {"message": "Damage reported and exception created", "sku": product.sku, "damaged_total": product.damaged_qty}

# ==========================================
# 3. ORDERS & FULL LIFECYCLE
# ==========================================
@api_router.get("/orders", response_model=List[OrderRead])
def list_orders(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Order)
    if status and status != "All":
        query = query.filter(Order.status == status)
    if priority and priority != "All":
        query = query.filter(Order.priority_level == priority)
    if search:
        s_pat = f"%{search}%"
        query = query.filter(or_(Order.order_number.ilike(s_pat), Order.customer_name.ilike(s_pat)))

    orders = query.order_by(desc(Order.priority_score), Order.delivery_deadline).all()
    return orders

@api_router.get("/orders/{order_id}")
def get_order_detail(order_id: int, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    items = db.query(OrderItem).filter(OrderItem.order_id == order.id).all()
    logs = db.query(ActivityLog).filter(ActivityLog.order_id == order.id).order_by(desc(ActivityLog.timestamp)).all()
    exceptions = db.query(WarehouseException).filter(WarehouseException.order_id == order.id).all()
    picking = db.query(PickingTask).filter(PickingTask.order_id == order.id).first()
    packing = db.query(PackingTask).filter(PackingTask.order_id == order.id).first()
    qc = db.query(QCCheck).filter(QCCheck.order_id == order.id).first()
    dispatch = db.query(Dispatch).filter(Dispatch.order_id == order.id).first()

    return {
        "order": OrderRead.model_validate(order),
        "items": [OrderItemRead.model_validate(i) for i in items],
        "activity_logs": [ActivityLogRead.model_validate(l) for l in logs],
        "exceptions": [WarehouseExceptionRead.model_validate(e) for e in exceptions],
        "picking_task": PickingTaskRead.model_validate(picking) if picking else None,
        "packing_task": PackingTaskRead.model_validate(packing) if packing else None,
        "qc_check": QCCheckRead.model_validate(qc) if qc else None,
        "dispatch": DispatchRead.model_validate(dispatch) if dispatch else None
    }

@api_router.post("/orders", response_model=OrderRead)
def create_order(payload: OrderCreate, db: Session = Depends(get_db)):
    count = db.query(Order).count() + 1001
    order_num = f"ORD-{count}"

    score, p_class, reasons, _ = calculate_order_priority(
        delivery_deadline=payload.delivery_deadline,
        customer_tier=payload.customer_tier,
        created_at=datetime.datetime.utcnow(),
        is_high_risk_zone=payload.zone_preference in ["Zone B", "Zone D"]
    )

    total_val = sum(i.quantity_requested * i.unit_price for i in payload.items)

    order = Order(
        order_number=order_num,
        customer_name=payload.customer_name,
        customer_tier=payload.customer_tier,
        delivery_deadline=payload.delivery_deadline,
        priority_level=p_class,
        priority_score=score,
        priority_reason="; ".join(reasons),
        status="Awaiting Allocation",
        shipping_address=payload.shipping_address,
        zone_preference=payload.zone_preference,
        total_value=total_val
    )
    db.add(order)
    db.flush()

    for item in payload.items:
        prod = db.query(Product).filter(Product.id == item.product_id).first()
        oi = OrderItem(
            order_id=order.id,
            product_id=item.product_id,
            sku=prod.sku if prod else item.sku,
            product_name=prod.name if prod else item.product_name,
            quantity_requested=item.quantity_requested,
            quantity_allocated=0,
            unit_price=item.unit_price or (prod.unit_price if prod else 0.0),
            status="pending"
        )
        db.add(oi)

    log = ActivityLog(
        order_id=order.id,
        entity_type="Order",
        entity_id=order.order_number,
        action="Order Created",
        description=f"Created {order.order_number} for {order.customer_name}. Calculated Priority Score: {score} ({p_class}).",
        performed_by="Order Gateway"
    )
    db.add(log)

    db.commit()
    db.refresh(order)
    return order

# ==========================================
# 4. SMART ALLOCATION ENDPOINTS
# ==========================================
@api_router.post("/orders/{order_id}/allocate")
def allocate_single_order(order_id: int, db: Session = Depends(get_db)):
    try:
        result = allocate_order_smartly(db, order_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@api_router.post("/allocation/run-global")
def trigger_global_allocation(db: Session = Depends(get_db)):
    result = run_global_allocation_solver(db)
    return result

# ==========================================
# 5. PICKING WORKFLOW
# ==========================================
@api_router.get("/picking/tasks", response_model=List[PickingTaskRead])
def list_picking_tasks(status: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(PickingTask).join(Order)
    if status and status != "All":
        query = query.filter(PickingTask.status == status)

    tasks = query.all()
    results = []
    for t in tasks:
        r = PickingTaskRead(
            id=t.id,
            order_id=t.order_id,
            picker_id=t.picker_id,
            picker_name=t.picker_name,
            zone=t.zone,
            optimized_route=t.optimized_route,
            estimated_distance_m=t.estimated_distance_m,
            estimated_duration_min=t.estimated_duration_min,
            status=t.status,
            started_at=t.started_at,
            completed_at=t.completed_at,
            created_at=t.created_at,
            order_number=t.order.order_number if t.order else None,
            customer_name=t.order.customer_name if t.order else None,
            priority_level=t.order.priority_level if t.order else None,
            items_count=len(t.order.items) if t.order else 0
        )
        results.append(r)
    return results

@api_router.post("/picking/tasks/{task_id}/start")
def start_picking(task_id: int, picker_name: str = "Marcus Cole", db: Session = Depends(get_db)):
    task = assign_picker_and_start(db, task_id, picker_name)
    return {"message": "Picking started", "task_id": task.id, "status": task.status}

@api_router.post("/picking/tasks/{task_id}/complete")
def complete_picking(task_id: int, db: Session = Depends(get_db)):
    task = complete_picking_task(db, task_id)
    return {"message": "Picking completed, moved to Packing", "task_id": task.id, "order_status": task.order.status if task.order else "Packing"}

# ==========================================
# 6. PACKING & QUALITY CONTROL
# ==========================================
@api_router.get("/packing/tasks", response_model=List[PackingTaskRead])
def list_packing_tasks(db: Session = Depends(get_db)):
    tasks = db.query(PackingTask).join(Order).all()
    results = []
    for t in tasks:
        results.append(PackingTaskRead(
            id=t.id,
            order_id=t.order_id,
            packer_name=t.packer_name,
            packaging_type=t.packaging_type,
            items_verified=t.items_verified,
            status=t.status,
            started_at=t.started_at,
            completed_at=t.completed_at,
            created_at=t.created_at,
            order_number=t.order.order_number if t.order else None,
            customer_name=t.order.customer_name if t.order else None,
            priority_level=t.order.priority_level if t.order else None
        ))
    return results

@api_router.post("/packing/tasks/{task_id}/complete")
def complete_packing(
    task_id: int,
    packaging_type: str = "Standard Reinforced Box",
    packer_name: str = "Elena Rostova",
    db: Session = Depends(get_db)
):
    task = db.query(PackingTask).filter(PackingTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Packing task not found")

    task.packaging_type = packaging_type
    task.packer_name = packer_name
    task.items_verified = True
    task.status = "completed"
    task.completed_at = datetime.datetime.utcnow()

    order = task.order
    if order:
        order.status = "QC"
        for item in order.items:
            item.quantity_packed = item.quantity_picked
            item.status = "packed"

        # Create QC Check record
        if not order.qc_check:
            qc = QCCheck(
                order_id=order.id,
                inspector_name="David Vance (QC Lead)",
                status="pending"
            )
            db.add(qc)

        log = ActivityLog(
            order_id=order.id,
            entity_type="Task",
            entity_id=f"PACK-{task.id}",
            action="Packing Completed",
            description=f"Packed securely in {packaging_type}. Order routed to QC Station.",
            performed_by=packer_name
        )
        db.add(log)

    db.commit()
    return {"message": "Packing completed, moved to QC", "order_status": "QC"}

@api_router.get("/qc/tasks", response_model=List[QCCheckRead])
def list_qc_checks(db: Session = Depends(get_db)):
    checks = db.query(QCCheck).join(Order).all()
    results = []
    for c in checks:
        results.append(QCCheckRead(
            id=c.id,
            order_id=c.order_id,
            inspector_name=c.inspector_name,
            sku_match=c.sku_match,
            qty_match=c.qty_match,
            no_damage=c.no_damage,
            packaging_ok=c.packaging_ok,
            label_verified=c.label_verified,
            status=c.status,
            failure_reason=c.failure_reason,
            notes=c.notes,
            checked_at=c.checked_at,
            order_number=c.order.order_number if c.order else None,
            customer_name=c.order.customer_name if c.order else None
        ))
    return results

@api_router.post("/qc/submit")
def submit_qc_check(
    order_id: int,
    sku_match: bool = True,
    qty_match: bool = True,
    no_damage: bool = True,
    packaging_ok: bool = True,
    label_verified: bool = True,
    failure_reason: Optional[str] = None,
    inspector_name: str = "David Vance (QC Lead)",
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    is_passed = all([sku_match, qty_match, no_damage, packaging_ok, label_verified])

    qc = order.qc_check
    if not qc:
        qc = QCCheck(order_id=order.id)
        db.add(qc)

    qc.inspector_name = inspector_name
    qc.sku_match = sku_match
    qc.qty_match = qty_match
    qc.no_damage = no_damage
    qc.packaging_ok = packaging_ok
    qc.label_verified = label_verified
    qc.status = "passed" if is_passed else "failed"
    qc.failure_reason = None if is_passed else (failure_reason or "Failed QC validation checklist")
    qc.checked_at = datetime.datetime.utcnow()

    if is_passed:
        order.status = "Ready for Dispatch"
        # Create Dispatch record
        if not order.dispatch:
            disp = Dispatch(
                order_id=order.id,
                carrier="FedEx Priority Freight",
                tracking_number=f"TRK-FDX-{order.order_number.replace('ORD-', '')}-9928",
                dispatch_status="ready"
            )
            db.add(disp)

        log = ActivityLog(
            order_id=order.id,
            entity_type="QC",
            entity_id=f"QC-{qc.id}",
            action="QC PASSED",
            description=f"Order {order.order_number} passed all 5 QC verification gates. Ready for Dispatch.",
            performed_by=inspector_name
        )
        db.add(log)
    else:
        order.status = "Exception"
        # Auto-create QC Exception
        create_warehouse_exception(
            db=db,
            exception_type="QC Failure",
            severity="High",
            problem=f"QC Check failed for order {order.order_number}: {qc.failure_reason}",
            evidence=f"Checklist failures: SKU:{sku_match}, Qty:{qty_match}, Damage:{no_damage}, Packaging:{packaging_ok}, Label:{label_verified}",
            recommended_decision="Hold order in QC Quarantine. Return to Packing Station for relabeling and repackaging.",
            order_id=order.id
        )

        log = ActivityLog(
            order_id=order.id,
            entity_type="QC",
            entity_id=f"QC-{qc.id}",
            action="QC FAILED",
            description=f"Order {order.order_number} failed QC checklist: {qc.failure_reason}.",
            performed_by=inspector_name
        )
        db.add(log)

    db.commit()
    return {"message": "QC check recorded", "status": qc.status, "order_status": order.status}

# ==========================================
# 7. DISPATCH & LOGISTICS
# ==========================================
@api_router.get("/dispatches", response_model=List[DispatchRead])
def list_dispatches(db: Session = Depends(get_db)):
    dispatches = db.query(Dispatch).join(Order).all()
    results = []
    for d in dispatches:
        results.append(DispatchRead(
            id=d.id,
            order_id=d.order_id,
            carrier=d.carrier,
            tracking_number=d.tracking_number,
            dispatch_status=d.dispatch_status,
            dispatched_at=d.dispatched_at,
            estimated_delivery=d.estimated_delivery,
            actual_delivery=d.actual_delivery,
            created_at=d.created_at,
            order_number=d.order.order_number if d.order else None,
            customer_name=d.order.customer_name if d.order else None,
            priority_level=d.order.priority_level if d.order else None
        ))
    return results

@api_router.post("/dispatches/{dispatch_id}/ship")
def mark_dispatched(
    dispatch_id: int,
    carrier: str = "FedEx Priority Freight",
    tracking_number: Optional[str] = None,
    db: Session = Depends(get_db)
):
    disp = db.query(Dispatch).filter(Dispatch.id == dispatch_id).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Dispatch record not found")

    disp.carrier = carrier
    disp.tracking_number = tracking_number or f"TRK-{carrier[:3].upper()}-{disp.order_id}-8821"
    disp.dispatch_status = "dispatched"
    disp.dispatched_at = datetime.datetime.utcnow()

    order = disp.order
    if order:
        order.status = "Dispatched"
        log = ActivityLog(
            order_id=order.id,
            entity_type="Dispatch",
            entity_id=disp.tracking_number,
            action="Order Dispatched",
            description=f"Order {order.order_number} handed over to carrier {carrier}. Tracking: {disp.tracking_number}.",
            performed_by="Sarah Jenkins (Dispatch Lead)"
        )
        db.add(log)

    db.commit()
    return {"message": "Order dispatched successfully", "tracking_number": disp.tracking_number, "status": "Dispatched"}

@api_router.post("/dispatches/{dispatch_id}/deliver")
def mark_delivered(dispatch_id: int, db: Session = Depends(get_db)):
    disp = db.query(Dispatch).filter(Dispatch.id == dispatch_id).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Dispatch record not found")

    disp.dispatch_status = "delivered"
    disp.actual_delivery = datetime.datetime.utcnow()

    order = disp.order
    if order:
        order.status = "Delivered"
        log = ActivityLog(
            order_id=order.id,
            entity_type="Dispatch",
            entity_id=disp.tracking_number or "N/A",
            action="Order Delivered",
            description=f"Proof of delivery confirmed for order {order.order_number}.",
            performed_by="Carrier Telemetry"
        )
        db.add(log)

    db.commit()
    return {"message": "Order marked delivered", "status": "Delivered"}

# ==========================================
# 8. EXCEPTION CENTER & DECISIONS
# ==========================================
@api_router.get("/exceptions", response_model=List[WarehouseExceptionRead])
def list_exceptions(status: Optional[str] = None, severity: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(WarehouseException)
    if status and status != "All":
        query = query.filter(WarehouseException.status == status)
    if severity and severity != "All":
        query = query.filter(WarehouseException.severity == severity)

    exceptions = query.order_by(desc(WarehouseException.created_at)).all()
    results = []
    for e in exceptions:
        results.append(WarehouseExceptionRead(
            id=e.id,
            exception_code=e.exception_code,
            order_id=e.order_id,
            product_id=e.product_id,
            exception_type=e.exception_type,
            severity=e.severity,
            problem=e.problem,
            evidence=e.evidence,
            recommended_decision=e.recommended_decision,
            resolution_notes=e.resolution_notes,
            status=e.status,
            created_at=e.created_at,
            resolved_at=e.resolved_at,
            order_number=e.order.order_number if e.order else None,
            product_sku=e.product_id and db.query(Product.sku).filter(Product.id == e.product_id).scalar() or None
        ))
    return results

@api_router.post("/exceptions/{exception_id}/resolve")
def resolve_exception_endpoint(exception_id: int, payload: ExceptionResolveRequest, db: Session = Depends(get_db)):
    try:
        exc = resolve_warehouse_exception(db, exception_id, payload.resolution_notes, payload.resolved_by)
        return {"message": "Exception resolved successfully", "exception_code": exc.exception_code, "status": exc.status}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@api_router.get("/decisions", response_model=List[DecisionRead])
def list_decisions(db: Session = Depends(get_db)):
    decisions = db.query(Decision).order_by(desc(Decision.created_at)).all()
    return decisions

@api_router.post("/decisions/{decision_id}/apply")
def apply_decision(decision_id: int, db: Session = Depends(get_db)):
    decision = db.query(Decision).filter(Decision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")

    decision.is_applied = True
    decision.applied_at = datetime.datetime.utcnow()

    # If it is the demo spotlight decision for SKU-101 (Order #1042 vs #1048), trigger smart allocation for #1042!
    if "1042" in decision.title or "SKU-101" in decision.title:
        ord_1042 = db.query(Order).filter(Order.order_number.like("%1042%")).first()
        if ord_1042:
            allocate_order_smartly(db, ord_1042.id)

    db.commit()
    return {"message": "Decision applied and recorded in SQLite", "decision_id": decision.id, "is_applied": True}

# ==========================================
# 9. ANALYTICS & RECHARTS DATA
# ==========================================
@api_router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics(db: Session = Depends(get_db)):
    orders_over_time = [
        {"time": "06:00", "orders": 12, "fulfilled": 10, "exceptions": 1},
        {"time": "08:00", "orders": 28, "fulfilled": 24, "exceptions": 2},
        {"time": "10:00", "orders": 45, "fulfilled": 39, "exceptions": 3},
        {"time": "12:00", "orders": 62, "fulfilled": 55, "exceptions": 4},
        {"time": "14:00", "orders": 85, "fulfilled": 78, "exceptions": 3},
        {"time": "16:00", "orders": 110, "fulfilled": 102, "exceptions": 5},
        {"time": "18:00", "orders": 128, "fulfilled": 121, "exceptions": 4}
    ]

    orders_by_status = [
        {"name": "Created/Prioritized", "value": db.query(Order).filter(Order.status.in_(["Created", "Prioritized", "Awaiting Allocation"])).count(), "color": "#94a3b8"},
        {"name": "Allocated", "value": db.query(Order).filter(Order.status == "Allocated").count(), "color": "#38bdf8"},
        {"name": "Picking", "value": db.query(Order).filter(Order.status == "Picking").count(), "color": "#818cf8"},
        {"name": "Packing", "value": db.query(Order).filter(Order.status == "Packing").count(), "color": "#a855f7"},
        {"name": "QC", "value": db.query(Order).filter(Order.status == "QC").count(), "color": "#f59e0b"},
        {"name": "Dispatched/Delivered", "value": db.query(Order).filter(Order.status.in_(["Dispatched", "Delivered", "Ready for Dispatch"])).count(), "color": "#10b981"},
        {"name": "Exception", "value": db.query(Order).filter(Order.status == "Exception").count(), "color": "#f43f5e"}
    ]

    orders_by_priority = [
        {"tier": "Platinum", "critical": 4, "high": 2, "avg_time_min": 18.5},
        {"tier": "Gold", "critical": 2, "high": 5, "avg_time_min": 26.0},
        {"tier": "Silver", "critical": 1, "high": 3, "avg_time_min": 35.2},
        {"tier": "Standard", "critical": 0, "high": 3, "avg_time_min": 48.0}
    ]

    inventory_health_distribution = [
        {"name": "Healthy (>150% Reorder)", "count": db.query(Product).filter(Product.status == "healthy").count(), "fill": "#10b981"},
        {"name": "Warning (100-150% Reorder)", "count": db.query(Product).filter(Product.status == "warning").count(), "fill": "#38bdf8"},
        {"name": "Low Stock (<= Reorder)", "count": db.query(Product).filter(Product.status == "low").count(), "fill": "#f59e0b"},
        {"name": "Critical (<= 50% Reorder)", "count": db.query(Product).filter(Product.status == "critical").count(), "fill": "#f97316"},
        {"name": "Out of Stock (0 units)", "count": db.query(Product).filter(Product.status == "out_of_stock").count(), "fill": "#ef4444"}
    ]

    picking_performance_by_zone = [
        {"zone": "Zone A (High Velocity)", "avg_duration_min": 4.2, "target_min": 5.0, "picks_completed": 142},
        {"zone": "Zone B (Heavy Industrial)", "avg_duration_min": 8.4, "target_min": 5.0, "picks_completed": 68},
        {"zone": "Zone C (Apparel & Packaging)", "avg_duration_min": 4.9, "target_min": 5.0, "picks_completed": 95},
        {"zone": "Zone D (Oversized)", "avg_duration_min": 5.5, "target_min": 5.0, "picks_completed": 44}
    ]

    exception_distribution = [
        {"type": "Stock Shortage", "count": 6, "percentage": 42},
        {"type": "Damaged Item", "count": 3, "percentage": 21},
        {"type": "Picking Delay", "count": 2, "percentage": 14},
        {"type": "QC Failure", "count": 2, "percentage": 14},
        {"type": "Quantity Mismatch", "count": 1, "percentage": 9}
    ]

    cycle_time_by_stage = [
        {"stage": "Order Priority", "avg_sec": 0.4, "sla_sec": 2.0},
        {"stage": "Smart Allocation", "avg_sec": 1.2, "sla_sec": 5.0},
        {"stage": "Picking Wave", "avg_sec": 310.0, "sla_sec": 420.0},
        {"stage": "Packing & Scan", "avg_sec": 180.0, "sla_sec": 240.0},
        {"stage": "5-Point QC", "avg_sec": 95.0, "sla_sec": 120.0},
        {"stage": "Carrier Staging", "avg_sec": 140.0, "sla_sec": 180.0}
    ]

    return AnalyticsResponse(
        orders_over_time=orders_over_time,
        orders_by_status=orders_by_status,
        orders_by_priority=orders_by_priority,
        inventory_health_distribution=inventory_health_distribution,
        picking_performance_by_zone=picking_performance_by_zone,
        exception_distribution=exception_distribution,
        cycle_time_by_stage=cycle_time_by_stage
    )

# ==========================================
# 10. SIMULATOR & COPILOT
# ==========================================
@api_router.post("/simulate", response_model=SimulatorResponse)
def simulate_endpoint(payload: SimulatorRequest, db: Session = Depends(get_db)):
    return run_what_if_simulation(db, payload)

@api_router.post("/copilot/ask", response_model=CopilotResponse)
def copilot_ask_endpoint(payload: CopilotRequest, db: Session = Depends(get_db)):
    return ask_smartstock_copilot(db, payload.question)

# ==========================================
# 11. NOTIFICATIONS, LOGS, REORDERS & SEARCH
# ==========================================
@api_router.get("/notifications", response_model=List[NotificationRead])
def list_notifications(db: Session = Depends(get_db)):
    return db.query(Notification).order_by(desc(Notification.created_at)).limit(20).all()

@api_router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notif_id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"message": "Marked read"}

@api_router.post("/notifications/read-all")
def mark_all_notifications_read(db: Session = Depends(get_db)):
    db.query(Notification).update({Notification.is_read: True})
    db.commit()
    return {"message": "All notifications marked read"}

@api_router.get("/activity", response_model=List[ActivityLogRead])
def list_activity_logs(limit: int = 50, db: Session = Depends(get_db)):
    return db.query(ActivityLog).order_by(desc(ActivityLog.timestamp)).limit(limit).all()

@api_router.get("/reorders", response_model=List[ReorderRecommendationRead])
def list_reorders(db: Session = Depends(get_db)):
    run_reorder_check(db)
    return db.query(ReorderRecommendation).order_by(desc(ReorderRecommendation.created_at)).all()

@api_router.post("/reorders/{rec_id}/order")
def place_reorder_po(rec_id: int, db: Session = Depends(get_db)):
    rec = db.query(ReorderRecommendation).filter(ReorderRecommendation.id == rec_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")

    rec.status = "ordered"
    prod = rec.product
    if prod:
        # Increase quantity simulating inbound PO receipt
        prev = prod.quantity
        prod.quantity += rec.suggested_reorder_qty
        calc = calculate_product_health_and_stockout(prod)
        prod.status = calc["status"]

        txn = InventoryTransaction(
            product_id=prod.id,
            sku=prod.sku,
            change_amount=rec.suggested_reorder_qty,
            previous_qty=prev,
            new_qty=prod.quantity,
            transaction_type="replenishment",
            note=f"Inbound replenishment PO completed (+{rec.suggested_reorder_qty} units)"
        )
        db.add(txn)

        log = ActivityLog(
            entity_type="Product",
            entity_id=prod.sku,
            action="Replenishment Received",
            description=f"Received +{rec.suggested_reorder_qty} units of {prod.sku}. Stock level restored to {prod.quantity}.",
            performed_by="Inbound Dock"
        )
        db.add(log)

    db.commit()
    return {"message": f"PO placed and {rec.suggested_reorder_qty} units replenished for {rec.sku}", "new_stock": prod.quantity if prod else 0}

@api_router.get("/search", response_model=GlobalSearchResponse)
def global_search(q: str = Query(..., min_length=1), db: Session = Depends(get_db)):
    query_str = f"%{q}%"
    results: List[SearchResultItem] = []

    # Search Orders
    orders = db.query(Order).filter(
        or_(Order.order_number.ilike(query_str), Order.customer_name.ilike(query_str))
    ).limit(5).all()
    for o in orders:
        results.append(SearchResultItem(
            category="Order",
            id=str(o.id),
            title=f"{o.order_number} • {o.customer_name}",
            subtitle=f"Status: {o.status} | Priority Score: {o.priority_score}",
            badge=o.priority_level,
            url_target=f"/orders?search={o.order_number}"
        ))

    # Search Products
    products = db.query(Product).filter(
        or_(Product.sku.ilike(query_str), Product.name.ilike(query_str), Product.category.ilike(query_str))
    ).limit(5).all()
    for p in products:
        results.append(SearchResultItem(
            category="Product",
            id=str(p.id),
            title=f"{p.sku} • {p.name}",
            subtitle=f"Stock: {p.available_quantity} Avail | Location: {p.location}",
            badge=p.status.upper(),
            url_target=f"/inventory?sku={p.sku}"
        ))

    # Search Exceptions
    exceptions = db.query(WarehouseException).filter(
        or_(WarehouseException.exception_code.ilike(query_str), WarehouseException.problem.ilike(query_str))
    ).limit(5).all()
    for e in exceptions:
        results.append(SearchResultItem(
            category="Exception",
            id=str(e.id),
            title=f"{e.exception_code} • {e.exception_type}",
            subtitle=e.problem[:60] + "...",
            badge=e.severity,
            url_target=f"/exceptions?code={e.exception_code}"
        ))

    return GlobalSearchResponse(
        query=q,
        total_results=len(results),
        results=results
    )

@api_router.post("/system/reset-demo")
def reset_demo_data(db: Session = Depends(get_db)):
    """
    Resets the SQLite warehouse database to canonical initial state for hackathon demos.
    """
    reset_and_reseed_database(db)
    return {"message": "Warehouse database successfully re-seeded to demo baseline."}

