import copy
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.entities import Product, Order, OrderItem
from app.services.priority_engine import calculate_order_priority
from app.schemas.schemas import SimulatorRequest, SimulatorResponse, SimulatedOrderResult

def run_what_if_simulation(db: Session, request: SimulatorRequest) -> SimulatorResponse:
    """
    Simulates inventory allocation and priority decisions entirely in memory.
    Zero modifications to the SQLite database.
    """
    # 1. Read product and competing orders
    product = db.query(Product).filter(Product.sku == request.sku).first()
    if not product:
        # Fallback to first product
        product = db.query(Product).first()

    actual_stock = product.available_quantity if product else 10
    simulated_stock = max(0, request.simulated_stock)

    # Find relevant orders demanding this product (or all pending orders)
    db_items = db.query(OrderItem).filter(OrderItem.sku == product.sku).all() if product else []
    if not db_items:
        db_items = db.query(OrderItem).limit(8).all()

    # Collect orders
    order_data = []
    for item in db_items:
        ord_obj = item.order
        if ord_obj:
            # Baseline priority
            b_score, b_class, b_reasons, _ = calculate_order_priority(
                delivery_deadline=ord_obj.delivery_deadline,
                customer_tier=ord_obj.customer_tier,
                created_at=ord_obj.created_at,
                is_high_risk_zone=ord_obj.zone_preference in ["Zone B", "Zone D"]
            )
            
            # Check if boosted in request
            is_boosted = ord_obj.order_number in request.boost_priority_orders
            if is_boosted:
                sim_score = min(100.0, b_score + 25.0)
                sim_class = "Critical" if sim_score >= 90 else "High"
            else:
                sim_score = b_score
                sim_class = b_class

            # Modify demand if requested
            base_dem = item.quantity_requested
            adj_dem = max(1, int(round(base_dem * (1.0 + (request.modify_demand_pct / 100.0)))))

            order_data.append({
                "order_number": ord_obj.order_number,
                "customer_tier": ord_obj.customer_tier,
                "deadline": ord_obj.delivery_deadline,
                "base_score": b_score,
                "base_class": b_class,
                "sim_score": sim_score,
                "sim_class": sim_class,
                "demanded": adj_dem,
                "item_id": item.id
            })

    # Deduplicate orders
    seen = set()
    unique_orders = []
    for o in order_data:
        if o["order_number"] not in seen:
            seen.add(o["order_number"])
            unique_orders.append(o)

    # Simulation Pass 1: BEFORE (with actual_stock and base scores)
    sorted_before = sorted(unique_orders, key=lambda x: (-x["base_score"], x["deadline"]))
    stock_pool_before = actual_stock
    before_alloc = {}
    for o in sorted_before:
        if stock_pool_before >= o["demanded"]:
            alloc = o["demanded"]
            stock_pool_before -= alloc
            status = "Fully Allocated"
        elif stock_pool_before > 0:
            alloc = stock_pool_before
            stock_pool_before = 0
            status = "Partially Allocated"
        else:
            alloc = 0
            status = "Awaiting Stock"
        before_alloc[o["order_number"]] = {"allocated": alloc, "status": status}

    # Simulation Pass 2: AFTER (with simulated_stock and sim_scores)
    sorted_after = sorted(unique_orders, key=lambda x: (-x["sim_score"], x["deadline"]))
    stock_pool_after = simulated_stock
    after_alloc = {}
    for o in sorted_after:
        if stock_pool_after >= o["demanded"]:
            alloc = o["demanded"]
            stock_pool_after -= alloc
            status = "Fully Allocated"
        elif stock_pool_after > 0:
            alloc = stock_pool_after
            stock_pool_after = 0
            status = "Partially Allocated"
        else:
            alloc = 0
            status = "Awaiting Stock"
        after_alloc[o["order_number"]] = {"allocated": alloc, "status": status}

    # Build comparative results
    impacted_results: List[SimulatedOrderResult] = []
    total_demanded = sum(o["demanded"] for o in unique_orders) or 1
    total_before = sum(before_alloc[o["order_number"]]["allocated"] for o in unique_orders)
    total_after = sum(after_alloc[o["order_number"]]["allocated"] for o in unique_orders)

    rate_before = round((total_before / total_demanded) * 100.0, 1)
    rate_after = round((total_after / total_demanded) * 100.0, 1)

    for o in unique_orders:
        onum = o["order_number"]
        b_res = before_alloc[onum]
        a_res = after_alloc[onum]

        if a_res["allocated"] > b_res["allocated"]:
            expl = f"Allocation increased by +{a_res['allocated'] - b_res['allocated']} units due to expanded stock pool ({actual_stock} → {simulated_stock})."
        elif a_res["allocated"] < b_res["allocated"]:
            expl = f"Allocation shifted to higher-priority orders in simulated queue."
        elif a_res["allocated"] == o["demanded"]:
            expl = "Maintained 100% fulfillment SLA."
        else:
            expl = "Pending next inbound replenishment cycle."

        impacted_results.append(SimulatedOrderResult(
            order_number=onum,
            priority_level=o["sim_class"],
            priority_score=o["sim_score"],
            quantity_demanded=o["demanded"],
            allocated_before=b_res["allocated"],
            allocated_after=a_res["allocated"],
            fulfillment_status_before=b_res["status"],
            fulfillment_status_after=a_res["status"],
            explanation=expl
        ))

    # Decision Summary
    diff = simulated_stock - actual_stock
    if diff > 0:
        decision_summary = f"Simulating +{diff} additional units of {request.sku} increased aggregate fulfillment rate from {rate_before}% to {rate_after}%, unblocking {len([r for r in impacted_results if r.allocated_after > r.allocated_before])} critical customer orders."
    elif diff < 0:
        decision_summary = f"Simulating a stock reduction of {abs(diff)} units reduced fulfillment rate to {rate_after}%, triggering potential SLA breach exceptions."
    else:
        decision_summary = f"Simulated priority re-weighting altered allocation sequence across {len(unique_orders)} active orders."

    # Bottleneck Impact
    picker_rate = max(1, request.picker_count)
    est_cycle_min = round(45.0 / (picker_rate * 0.4), 1)
    bottleneck_impact = f"With {request.picker_count} active pickers deployed, estimated wave picking completion is {est_cycle_min} minutes (Optimal throughput benchmark: < 15 mins)."

    return SimulatorResponse(
        sku=request.sku,
        actual_stock=actual_stock,
        simulated_stock=simulated_stock,
        fulfillment_rate_before=rate_before,
        fulfillment_rate_after=rate_after,
        orders_impacted=impacted_results,
        decision_summary=decision_summary,
        bottleneck_impact=bottleneck_impact
    )
