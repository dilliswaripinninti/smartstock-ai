import datetime
import json
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import (
    Order, OrderItem, Product, PickingTask, PackingTask,
    ActivityLog, Notification
)

def optimize_picking_route(locations: List[str]) -> Dict[str, Any]:
    """
    Implements warehouse aisle-bay-shelf TSP heuristic sorting.
    Example input: ["C3", "A4", "B7", "A1", "B2"]
    Optimized output: ["A1", "A4", "B2", "B7", "C3"]
    """
    if not locations:
        locations = ["A1", "A4", "B2", "B7", "C3"]

    def location_sort_key(loc: str):
        # Format e.g. 'A-01-1' or 'A4'
        clean = loc.replace("-", "").strip()
        zone_char = clean[0] if clean else "A"
        num_part = ""
        for ch in clean[1:]:
            if ch.isdigit():
                num_part += ch
            else:
                break
        num = int(num_part) if num_part else 1
        return (zone_char, num)

    sorted_locs = sorted(locations, key=location_sort_key)
    
    # Calculate estimated distance (meters) and duration (minutes)
    dist = 25.0 + (len(sorted_locs) * 18.5)
    duration = 2.0 + (len(sorted_locs) * 1.4)

    return {
        "route": sorted_locs,
        "estimated_distance_m": round(dist, 1),
        "estimated_duration_min": round(duration, 1)
    }

def assign_picker_and_start(
    db: Session,
    task_id: int,
    picker_name: str = "Marcus Cole (Zone Lead)"
) -> PickingTask:
    task = db.query(PickingTask).filter(PickingTask.id == task_id).first()
    if not task:
        raise ValueError("Picking task not found")

    task.picker_name = picker_name
    task.status = "in_progress"
    task.started_at = datetime.datetime.utcnow()

    order = task.order
    if order:
        order.status = "Picking"
        log = ActivityLog(
            order_id=order.id,
            entity_type="Task",
            entity_id=f"PICK-{task.id}",
            action="Picking Started",
            description=f"Picker {picker_name} started wave picking along optimized route: {task.optimized_route}.",
            performed_by=picker_name
        )
        db.add(log)

    db.commit()
    return task

def complete_picking_task(db: Session, task_id: int) -> PickingTask:
    task = db.query(PickingTask).filter(PickingTask.id == task_id).first()
    if not task:
        raise ValueError("Picking task not found")

    task.status = "completed"
    task.completed_at = datetime.datetime.utcnow()

    order = task.order
    if order:
        # Mark all items as picked
        for item in order.items:
            item.quantity_picked = item.quantity_allocated
            item.status = "picked"

        # Advance order to Packing
        order.status = "Packing"

        # Create or activate PackingTask
        if not order.packing_task:
            pack_task = PackingTask(
                order_id=order.id,
                packer_name="Elena Rostova (Station 3)",
                packaging_type="Standard Reinforced Box",
                status="pending"
            )
            db.add(pack_task)

        log = ActivityLog(
            order_id=order.id,
            entity_type="Task",
            entity_id=f"PICK-{task.id}",
            action="Picking Completed",
            description=f"Picking wave completed for {order.order_number}. Order queued at Packing Station.",
            performed_by=task.picker_name or "System"
        )
        db.add(log)

    db.commit()
    return task
