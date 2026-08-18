import datetime
import json
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import (
    Order, OrderItem, Product, InventoryTransaction,
    WarehouseException, Decision, Notification, ActivityLog,
    PickingTask, ReorderRecommendation
)
from app.services.priority_engine import calculate_order_priority
from app.services.reorder_engine import calculate_product_health_and_stockout

def allocate_order_smartly(db: Session, target_order_id: int) -> Dict[str, Any]:
    """
    Executes smart multi-order priority-driven allocation for a target order and its competing demand.
    Updates SQLite DB, creates shortage exceptions, decisions, inventory transactions, and logs.
    """
    target_order = db.query(Order).filter(Order.id == target_order_id).first()
    if not target_order:
        raise ValueError(f"Order #{target_order_id} not found")

    # Refresh target order priority
    score, p_class, reasons, breakdown = calculate_order_priority(
        delivery_deadline=target_order.delivery_deadline,
        customer_tier=target_order.customer_tier,
        created_at=target_order.created_at,
        is_high_risk_zone=target_order.zone_preference in ["Zone B", "Zone D"]
    )
    target_order.priority_score = score
    target_order.priority_level = p_class
    target_order.priority_reason = "; ".join(reasons)

    allocation_results = []
    created_exceptions = []
    created_decisions = []

    for item in target_order.items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if not product:
            continue

        needed = item.quantity_requested - item.quantity_allocated
        if needed <= 0:
            continue

        # Find competing orders requesting the same product that are not yet fully allocated
        competing_items = db.query(OrderItem).join(Order).filter(
            OrderItem.product_id == product.id,
            Order.status.in_(["Created", "Prioritized", "Awaiting Allocation", "Partially Allocated"]),
            OrderItem.quantity_requested > OrderItem.quantity_allocated
        ).all()

        # Build list of competing orders with priority scores
        competitors = []
        for comp_item in competing_items:
            comp_order = comp_item.order
            # Re-verify priority
            c_score, c_class, c_reasons, _ = calculate_order_priority(
                delivery_deadline=comp_order.delivery_deadline,
                customer_tier=comp_order.customer_tier,
                created_at=comp_order.created_at,
                is_high_risk_zone=comp_order.zone_preference in ["Zone B", "Zone D"]
            )
            comp_order.priority_score = c_score
            comp_order.priority_level = c_class
            comp_order.priority_reason = "; ".join(c_reasons)
            competitors.append({
                "order": comp_order,
                "item": comp_item,
                "demand": comp_item.quantity_requested - comp_item.quantity_allocated,
                "priority_score": c_score,
                "order_number": comp_order.order_number
            })

        # Sort all competing demands by priority_score descending, then deadline ascending
        competitors.sort(key=lambda x: (-x["priority_score"], x["order"].delivery_deadline))

        # Check total non-reserved available stock
        available_stock = product.available_quantity
        stock_pool = available_stock

        decision_breakdown = []

        for candidate in competitors:
            c_item = candidate["item"]
            c_order = candidate["order"]
            c_demand = candidate["demand"]

            if stock_pool >= c_demand:
                allocated_now = c_demand
                stock_pool -= allocated_now
                full = True
            elif stock_pool > 0:
                allocated_now = stock_pool
                stock_pool = 0
                full = False
            else:
                allocated_now = 0
                full = False

            if allocated_now > 0:
                prev_qty = product.quantity
                prev_reserved = product.reserved_qty
                
                # Update item and product reservation
                c_item.quantity_allocated += allocated_now
                product.reserved_qty = (product.reserved_qty or 0) + allocated_now
                
                if c_item.quantity_allocated >= c_item.quantity_requested:
                    c_item.status = "allocated"
                else:
                    c_item.status = "partial"

                # Record Inventory Transaction
                txn = InventoryTransaction(
                    product_id=product.id,
                    sku=product.sku,
                    change_amount=-allocated_now,  # reserved from available pool
                    previous_qty=product.quantity,
                    new_qty=product.quantity,
                    transaction_type="allocation",
                    reference_id=c_order.order_number,
                    note=f"Allocated {allocated_now} units to {c_order.order_number} (Priority {candidate['priority_score']})"
                )
                db.add(txn)

                # Activity Log
                log = ActivityLog(
                    order_id=c_order.id,
                    entity_type="Order",
                    entity_id=c_order.order_number,
                    action="Inventory Allocated",
                    description=f"Smart Allocation Engine allocated {allocated_now}/{c_item.quantity_requested} units of {product.sku} to {c_order.order_number} (Score: {candidate['priority_score']}).",
                    performed_by="Smart Allocation Engine"
                )
                db.add(log)

            # Update Order Status
            all_items = c_order.items
            all_allocated = all(i.quantity_allocated >= i.quantity_requested for i in all_items)
            any_allocated = any(i.quantity_allocated > 0 for i in all_items)

            if all_allocated:
                c_order.status = "Allocated"
                # Generate Picking Task if not present
                if not c_order.picking_task:
                    zone_route = json.dumps(["A1", "A4", "B2", "B7", "C3"])
                    pick_task = PickingTask(
                        order_id=c_order.id,
                        zone=c_order.zone_preference or "Zone A",
                        optimized_route=zone_route,
                        estimated_distance_m=round(45.0 + len(all_items) * 25.0, 1),
                        estimated_duration_min=round(3.0 + len(all_items) * 2.2, 1),
                        status="pending"
                    )
                    db.add(pick_task)
            elif any_allocated:
                c_order.status = "Partially Allocated"
            else:
                c_order.status = "Awaiting Allocation"

            decision_breakdown.append({
                "order_number": c_order.order_number,
                "priority_score": candidate["priority_score"],
                "demanded": c_demand,
                "allocated": allocated_now,
                "status": c_order.status
            })

            # Check if shortage exception is needed for candidate
            shortage = c_demand - allocated_now
            if shortage > 0 and c_order.id == target_order.id:
                exc_code = f"EXC-SHORT-{c_order.order_number}-{product.sku}"
                existing_exc = db.query(WarehouseException).filter(
                    WarehouseException.exception_code == exc_code,
                    WarehouseException.status == "open"
                ).first()

                if not existing_exc:
                    exc = WarehouseException(
                        exception_code=exc_code,
                        order_id=c_order.id,
                        product_id=product.id,
                        exception_type="Stock Shortage",
                        severity="Critical" if c_order.priority_score >= 90 else "High",
                        problem=f"Shortage of {shortage} units for {product.sku} ({product.name}) on order {c_order.order_number}.",
                        evidence=f"Required: {item.quantity_requested} units | Allocated: {item.quantity_allocated} units | Available Warehouse Stock: 0 units.",
                        recommended_decision=f"Allocate available {allocated_now} units to {c_order.order_number} to meet partial fulfillment. Expedite emergency replenishment of {max(product.reorder_qty, shortage * 3)} units from Supplier.",
                        status="open"
                    )
                    db.add(exc)
                    created_exceptions.append(exc)

                    # Trigger Reorder Recommendation
                    reorder_rec = ReorderRecommendation(
                        product_id=product.id,
                        sku=product.sku,
                        product_name=product.name,
                        current_stock=product.available_quantity,
                        reorder_point=product.reorder_point,
                        suggested_reorder_qty=max(product.reorder_qty, shortage * 4),
                        days_until_stockout=0.0,
                        status="pending"
                    )
                    db.add(reorder_rec)

                    # Notification
                    notif = Notification(
                        title=f"Stock Shortage on {c_order.order_number}",
                        message=f"Order {c_order.order_number} has a shortage of {shortage} units for {product.sku}. Partial allocation completed.",
                        severity="critical" if c_order.priority_score >= 90 else "warning",
                        category="order",
                        action_url=f"/exceptions?code={exc_code}"
                    )
                    db.add(notif)

        # Create AI Decision Record
        comp_details_str = ", ".join([f"{d['order_number']}: {d['allocated']}/{d['demanded']} allocated (Score {d['priority_score']})" for d in decision_breakdown])
        decision_record = Decision(
            decision_type="smart_allocation",
            title=f"AI Allocation for {product.sku} across {len(competitors)} Competing Orders",
            context_data=json.dumps(decision_breakdown),
            reasoning=f"Allocated {product.sku} in strict descending order of priority score. Breakdown: {comp_details_str}.",
            applied_by="SmartStock AI Allocation Engine",
            is_applied=True,
            applied_at=datetime.datetime.utcnow()
        )
        db.add(decision_record)
        created_decisions.append(decision_record)

        # Update product status
        p_calc = calculate_product_health_and_stockout(product)
        product.status = p_calc["status"]

        allocation_results.append({
            "sku": product.sku,
            "product_name": product.name,
            "decision_breakdown": decision_breakdown
        })

    db.commit()

    return {
        "order_id": target_order.id,
        "order_number": target_order.order_number,
        "status": target_order.status,
        "priority_score": target_order.priority_score,
        "allocation_results": allocation_results,
        "exceptions_created": len(created_exceptions),
        "decisions_created": len(created_decisions)
    }

def run_global_allocation_solver(db: Session) -> Dict[str, Any]:
    """
    Solves smart allocation across all pending and awaiting orders in the warehouse.
    """
    pending_orders = db.query(Order).filter(
        Order.status.in_(["Created", "Prioritized", "Awaiting Allocation", "Partially Allocated"])
    ).all()

    # Sort orders by priority score descending
    for order in pending_orders:
        score, p_class, reasons, _ = calculate_order_priority(
            delivery_deadline=order.delivery_deadline,
            customer_tier=order.customer_tier,
            created_at=order.created_at,
            is_high_risk_zone=order.zone_preference in ["Zone B", "Zone D"]
        )
        order.priority_score = score
        order.priority_level = p_class
        order.priority_reason = "; ".join(reasons)

    pending_orders.sort(key=lambda o: -o.priority_score)

    results = []
    for order in pending_orders:
        res = allocate_order_smartly(db, order.id)
        results.append(res)

    db.commit()
    return {
        "processed_orders_count": len(pending_orders),
        "summary": results
    }
