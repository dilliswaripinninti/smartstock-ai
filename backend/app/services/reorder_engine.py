import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import Product, ReorderRecommendation, Notification, ActivityLog

def calculate_product_health_and_stockout(product: Product) -> Dict[str, Any]:
    """
    Computes stockout prediction days and status classification for a single product.
    Days Until Stockout = Available Quantity / Average Daily Demand
    """
    avail = product.available_quantity
    demand = max(0.1, product.avg_daily_demand or 1.0)
    days_until_stockout = round(avail / demand, 1)

    if avail <= 0:
        status = "out_of_stock"
    elif avail <= (product.reorder_point / 2):
        status = "critical"
    elif avail <= product.reorder_point:
        status = "low"
    elif avail <= (product.reorder_point * 1.5):
        status = "warning"
    else:
        status = "healthy"

    return {
        "available_quantity": avail,
        "days_until_stockout": days_until_stockout,
        "status": status,
        "is_reorder_needed": avail <= product.reorder_point
    }

def run_reorder_check(db: Session) -> List[ReorderRecommendation]:
    """
    Scans inventory for products where Available Quantity <= Reorder Point.
    Generates ReorderRecommendation records and high-priority notifications.
    """
    products = db.query(Product).all()
    created_recommendations = []

    for product in products:
        calc = calculate_product_health_and_stockout(product)
        product.status = calc["status"]

        if calc["is_reorder_needed"]:
            # Check if pending recommendation already exists
            existing = db.query(ReorderRecommendation).filter(
                ReorderRecommendation.product_id == product.id,
                ReorderRecommendation.status == "pending"
            ).first()

            if not existing:
                # Recommended quantity based on EOQ / reorder_qty
                suggested_qty = max(product.reorder_qty, int(product.avg_daily_demand * 14))  # 2 weeks safety buffer
                rec = ReorderRecommendation(
                    product_id=product.id,
                    sku=product.sku,
                    product_name=product.name,
                    current_stock=product.available_quantity,
                    reorder_point=product.reorder_point,
                    suggested_reorder_qty=suggested_qty,
                    days_until_stockout=calc["days_until_stockout"],
                    status="pending"
                )
                db.add(rec)
                created_recommendations.append(rec)

                # Add Notification
                severity = "critical" if calc["status"] in ["critical", "out_of_stock"] else "warning"
                notif = Notification(
                    title=f"Inventory Alert: {product.sku}",
                    message=f"{product.sku} ({product.name}) stock level is {product.available_quantity} units (Reorder Point: {product.reorder_point}). Stockout predicted in ~{calc['days_until_stockout']} days.",
                    severity=severity,
                    category="inventory",
                    action_url=f"/inventory?sku={product.sku}"
                )
                db.add(notif)

                # Log activity
                log = ActivityLog(
                    entity_type="Product",
                    entity_id=product.sku,
                    action="Reorder Recommendation Generated",
                    description=f"AI Reorder Engine detected {product.sku} at {product.available_quantity} units. Recommended ordering {suggested_qty} units.",
                    performed_by="Reorder Engine"
                )
                db.add(log)

    db.commit()
    return created_recommendations
