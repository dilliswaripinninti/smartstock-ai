import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import (
    WarehouseException, Decision, Order, Product,
    InventoryTransaction, ActivityLog, Notification
)

def create_warehouse_exception(
    db: Session,
    exception_type: str,
    severity: str,
    problem: str,
    evidence: str,
    recommended_decision: str,
    order_id: Optional[int] = None,
    product_id: Optional[int] = None
) -> WarehouseException:
    code_suffix = f"{int(datetime.datetime.utcnow().timestamp()) % 10000:04d}"
    code = f"EXC-{exception_type[:3].upper()}-{code_suffix}"

    exc = WarehouseException(
        exception_code=code,
        order_id=order_id,
        product_id=product_id,
        exception_type=exception_type,
        severity=severity,
        problem=problem,
        evidence=evidence,
        recommended_decision=recommended_decision,
        status="open"
    )
    db.add(exc)

    # Add notification
    notif = Notification(
        title=f"Exception Alert: {exception_type} ({severity})",
        message=f"{problem} [Recommended: {recommended_decision[:80]}...]",
        severity=severity.lower(),
        category="order" if order_id else "inventory",
        action_url=f"/exceptions?code={code}"
    )
    db.add(notif)

    # Activity log
    log = ActivityLog(
        order_id=order_id,
        entity_type="Exception",
        entity_id=code,
        action="Exception Flagged",
        description=f"{severity} Exception ({exception_type}) flagged: {problem}",
        performed_by="Exception Detection Engine"
    )
    db.add(log)

    db.commit()
    return exc

def resolve_warehouse_exception(
    db: Session,
    exception_id: int,
    resolution_notes: str,
    resolved_by: str = "Operations Lead"
) -> WarehouseException:
    exc = db.query(WarehouseException).filter(WarehouseException.id == exception_id).first()
    if not exc:
        raise ValueError("Exception not found")

    exc.status = "resolved"
    exc.resolution_notes = resolution_notes
    exc.resolved_at = datetime.datetime.utcnow()

    # Create permanent Decision record
    decision = Decision(
        decision_type="exception_resolution",
        title=f"Resolution for {exc.exception_code} ({exc.exception_type})",
        context_data=f"Problem: {exc.problem} | Evidence: {exc.evidence}",
        reasoning=f"Approved recommendation: {exc.recommended_decision}. Notes: {resolution_notes}",
        applied_by=resolved_by,
        is_applied=True,
        applied_at=datetime.datetime.utcnow()
    )
    db.add(decision)

    # If linked to an order that was stalled in Exception, check if it can advance
    if exc.order:
        if exc.order.status == "Exception":
            exc.order.status = "Prioritized"

    # Activity log
    log = ActivityLog(
        order_id=exc.order_id,
        entity_type="Exception",
        entity_id=exc.exception_code,
        action="Exception Resolved",
        description=f"Exception {exc.exception_code} resolved by {resolved_by}. Resolution: {resolution_notes}",
        performed_by=resolved_by
    )
    db.add(log)

    # Notification
    notif = Notification(
        title=f"Exception Resolved: {exc.exception_code}",
        message=f"{exc.exception_type} on {exc.exception_code} successfully resolved.",
        severity="success",
        category="system",
        action_url=f"/exceptions?code={exc.exception_code}"
    )
    db.add(notif)

    db.commit()
    return exc
