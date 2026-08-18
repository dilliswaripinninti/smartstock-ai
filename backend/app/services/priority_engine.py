import datetime
from typing import Tuple, List, Dict, Any

def calculate_order_priority(
    delivery_deadline: datetime.datetime,
    customer_tier: str,
    created_at: datetime.datetime,
    stock_available_ratio: float = 1.0,
    is_high_risk_zone: bool = False,
    now: datetime.datetime = None
) -> Tuple[float, str, List[str], Dict[str, float]]:
    """
    Calculates deterministic priority score (0-100), classification, reason list, and component breakdown.
    Formula:
    Priority Score = (Urgency * 0.40) + (Customer Priority * 0.25) + (Order Age * 0.15) + (Stock Availability * 0.10) + (Delivery Risk * 0.10)
    """
    if now is None:
        now = datetime.datetime.utcnow()

    reasons: List[str] = []

    # 1. Urgency (40% weight) - based on time left until deadline
    time_left = (delivery_deadline - now).total_seconds() / 3600.0  # in hours
    if time_left <= 0:
        urgency_score = 100.0
        reasons.append("Delivery deadline past due or due immediately")
    elif time_left <= 6:
        urgency_score = 100.0
        reasons.append("Delivery due today (< 6 hours remaining)")
    elif time_left <= 12:
        urgency_score = 92.0
        reasons.append("Delivery due within 12 hours")
    elif time_left <= 24:
        urgency_score = 80.0
        reasons.append("Delivery due within 24 hours")
    elif time_left <= 48:
        urgency_score = 60.0
        reasons.append("Standard 2-day fulfillment window")
    elif time_left <= 96:
        urgency_score = 40.0
    else:
        urgency_score = 20.0

    # 2. Customer Priority (25% weight)
    tier_upper = customer_tier.upper()
    if "PLATINUM" in tier_upper or "VIP" in tier_upper:
        customer_score = 100.0
        reasons.append("Platinum Tier Enterprise SLA customer")
    elif "GOLD" in tier_upper:
        customer_score = 80.0
        reasons.append("Gold Tier priority account")
    elif "SILVER" in tier_upper:
        customer_score = 55.0
    else:
        customer_score = 25.0

    # 3. Order Age / Queue Wait Time (15% weight)
    age_hours = max(0.0, (now - created_at).total_seconds() / 3600.0)
    if age_hours >= 36:
        age_score = 100.0
        reasons.append("Order waiting in queue over 36 hours")
    elif age_hours >= 12:
        age_score = 80.0
        reasons.append("Order waiting in queue over 12 hours")
    elif age_hours >= 4:
        age_score = 60.0
        reasons.append("Order awaiting processing over 4 hours")
    else:
        age_score = 30.0

    # 4. Stock Availability / Scarcity Risk (10% weight)
    # Scarcity metric (e.g., competing demand or low ratio)
    if stock_available_ratio <= 0.3:
        stock_score = 100.0
        reasons.append("Critical inventory scarcity - high competing demand")
    elif stock_available_ratio <= 0.7:
        stock_score = 85.0
        reasons.append("Limited stock availability")
    else:
        stock_score = 50.0

    # 5. Delivery Risk / Complexity (10% weight)
    if is_high_risk_zone:
        delivery_risk_score = 100.0
        reasons.append("High logistics congestion / specialized shipping route")
    elif time_left <= 12:
        delivery_risk_score = 80.0
        reasons.append("Tight courier pickup window (< 12 hours)")
    else:
        delivery_risk_score = 30.0

    # Weighted calculation
    raw_score = (
        (urgency_score * 0.40) +
        (customer_score * 0.25) +
        (age_score * 0.15) +
        (stock_score * 0.10) +
        (delivery_risk_score * 0.10)
    )

    final_score = round(max(0.0, min(100.0, raw_score)), 1)

    # Classification
    if final_score >= 90.0:
        classification = "Critical"
    elif final_score >= 70.0:
        classification = "High"
    elif final_score >= 40.0:
        classification = "Medium"
    else:
        classification = "Low"

    breakdown = {
        "urgency": urgency_score,
        "customer": customer_score,
        "age": age_score,
        "stock": stock_score,
        "delivery_risk": delivery_risk_score,
        "final_score": final_score
    }

    return final_score, classification, reasons, breakdown
