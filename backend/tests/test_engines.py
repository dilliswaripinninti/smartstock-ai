import os
import sys
import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.models.entities import (
    Base, Product, Order, OrderItem, WarehouseException, Decision,
    ReorderRecommendation, Bottleneck, PickingTask, ActivityLog
)
from app.services.seed import seed_database_if_empty
from app.services.priority_engine import calculate_order_priority
from app.services.allocation_engine import allocate_order_smartly
from app.services.reorder_engine import calculate_product_health_and_stockout, run_reorder_check
from app.services.picking_engine import optimize_picking_route, complete_picking_task
from app.services.exception_engine import resolve_warehouse_exception
from app.services.simulator import run_what_if_simulation
from app.schemas.schemas import SimulatorRequest
from app.services.copilot_service import ask_smartstock_copilot

def test_all_backend_engines():
    print("========================================")
    print("RUNNING SMARTSTOCK AI BACKEND TEST SUITE")
    print("========================================")

    # Use an isolated in-memory test database for idempotent test execution
    test_engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=test_engine)
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    db = TestSession()

    try:
        # Seed test database with canonical dataset
        seed_database_if_empty(db)

        # 1. Test Priority Engine
        now = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
        score, p_class, reasons, breakdown = calculate_order_priority(
            delivery_deadline=now + datetime.timedelta(hours=4),
            customer_tier="Platinum",
            created_at=now - datetime.timedelta(hours=14),
            is_high_risk_zone=False,
            now=now
        )
        print(f"[TEST 1] Priority Engine: Score = {score}, Class = {p_class}")
        assert score >= 90.0, f"Expected critical score >= 90, got {score}"
        assert p_class == "Critical"
        assert len(reasons) >= 3
        print("[PASS] Priority Engine test")

        # 2. Test Reorder Engine & Stockout Prediction
        p101 = db.query(Product).filter(Product.sku == "SKU-101").first()
        assert p101 is not None
        calc = calculate_product_health_and_stockout(p101)
        print(f"[TEST 2] SKU-101 Health: Avail = {calc['available_quantity']}, Days until stockout = {calc['days_until_stockout']}, Status = {calc['status']}")
        assert calc["available_quantity"] == 7
        assert calc["days_until_stockout"] > 0
        print("[PASS] Reorder Engine test")

        # 3. Test Picking Route Optimization
        route_res = optimize_picking_route(["C3", "A4", "B2", "B7", "A1"])
        print(f"[TEST 3] Optimized Route: {route_res['route']}, Est Dist: {route_res['estimated_distance_m']}m")
        assert route_res["route"] == ["A1", "A4", "B2", "B7", "C3"]
        print("[PASS] Picking Route Optimizer test")

        # 4. CRITICAL DEMO SCENARIO TEST: Order #1042 vs #1048
        ord_1042 = db.query(Order).filter(Order.order_number == "ORD-1042").first()
        ord_1048 = db.query(Order).filter(Order.order_number == "ORD-1048").first()
        assert ord_1042 is not None and ord_1048 is not None

        print(f"[TEST 4] Executing Critical Demo Allocation: ORD-1042 (Demand 10) vs ORD-1048 (Demand 5) on SKU-101 (Stock 7)")
        alloc_res = allocate_order_smartly(db, ord_1042.id)
        
        # Verify ORD-1042 received 7 units and is Partially Allocated
        db.refresh(ord_1042)
        db.refresh(ord_1048)
        db.refresh(p101)

        item_1042 = ord_1042.items[0]
        item_1048 = ord_1048.items[0]

        print(f"-> ORD-1042: Allocated = {item_1042.quantity_allocated}/{item_1042.quantity_requested}, Status = {ord_1042.status}")
        print(f"-> ORD-1048: Allocated = {item_1048.quantity_allocated}/{item_1048.quantity_requested}, Status = {ord_1048.status}")
        print(f"-> SKU-101: Qty = {p101.quantity}, Reserved = {p101.reserved_qty}, Avail = {p101.available_quantity}")

        assert item_1042.quantity_allocated == 7
        assert ord_1042.status == "Partially Allocated"
        assert item_1048.quantity_allocated == 0
        assert ord_1048.status == "Awaiting Allocation"
        assert p101.available_quantity == 0

        # Verify Shortage Exception created
        shortage_exc = db.query(WarehouseException).filter(
            WarehouseException.order_id == ord_1042.id,
            WarehouseException.exception_type == "Stock Shortage"
        ).first()
        assert shortage_exc is not None
        print(f"-> Shortage Exception Created: {shortage_exc.exception_code} ({shortage_exc.problem})")
        print("[PASS] Critical Demo Scenario test")

        # 5. Test Exception Resolution Lifecycle
        resolved_exc = resolve_warehouse_exception(db, shortage_exc.id, "Approved emergency 50 unit replenishment PO #9941.", "Lead Architect")
        assert resolved_exc.status == "resolved"
        assert resolved_exc.resolution_notes is not None
        print("[PASS] Exception Resolution test")

        # 6. Test Simulator Isolation (DB must NOT be modified)
        stock_before_sim = p101.quantity
        reserved_before_sim = p101.reserved_qty
        
        sim_req = SimulatorRequest(sku="SKU-101", simulated_stock=25, modify_demand_pct=0.0, picker_count=12)
        sim_resp = run_what_if_simulation(db, sim_req)
        
        db.refresh(p101)
        assert p101.quantity == stock_before_sim
        assert p101.reserved_qty == reserved_before_sim
        assert sim_resp.simulated_stock == 25
        assert sim_resp.fulfillment_rate_after >= sim_resp.fulfillment_rate_before
        print(f"[TEST 6] Simulator: Before Rate = {sim_resp.fulfillment_rate_before}%, After Rate = {sim_resp.fulfillment_rate_after}% (DB unmutated)")
        print("[PASS] Simulator Isolation test")

        # 7. Test AI Copilot Grounded Answers
        copilot_resp = ask_smartstock_copilot(db, "Why is Order #1042 delayed?")
        assert "1042" in copilot_resp.answer
        assert len(copilot_resp.suggested_actions) > 0
        print(f"[TEST 7] Copilot response: {copilot_resp.answer[:120]}...")
        print("[PASS] AI Copilot Grounded Reasoning test")

        print("========================================")
        print("ALL 7 BACKEND ENGINE TESTS PASSED 100%!")
        print("========================================")

    finally:
        db.close()

if __name__ == "__main__":
    test_all_backend_engines()
