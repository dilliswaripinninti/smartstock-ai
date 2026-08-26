import urllib.request
import json
import sys

def test_live_api():
    print("============================================")
    print("VERIFYING LIVE REST API & DEMO SCENARIO")
    print("============================================")

    # 1. Reset DB to canonical baseline
    req_reset = urllib.request.Request("http://127.0.0.1:8000/api/system/reset-demo", data=b"", headers={"Content-Type": "application/json"})
    reset_res = json.loads(urllib.request.urlopen(req_reset).read().decode())
    print("-> System Reset:", reset_res["message"])

    # 2. Query Orders & Identify Demo Orders
    orders_data = json.loads(urllib.request.urlopen("http://127.0.0.1:8000/api/orders").read().decode())
    ord_1042 = next(o for o in orders_data if "1042" in o["order_number"])
    ord_1048 = next(o for o in orders_data if "1048" in o["order_number"])
    print(f"-> Found ORD-1042 (ID: {ord_1042['id']}, Score: {ord_1042['priority_score']}, Status: {ord_1042['status']})")
    print(f"-> Found ORD-1048 (ID: {ord_1048['id']}, Score: {ord_1048['priority_score']}, Status: {ord_1048['status']})")

    # 3. Trigger Smart Allocation on ORD-1042
    alloc_req = urllib.request.Request(f"http://127.0.0.1:8000/api/orders/{ord_1042['id']}/allocate", data=b"", headers={"Content-Type": "application/json"})
    alloc_res = json.loads(urllib.request.urlopen(alloc_req).read().decode())
    print("-> Allocation API Result:", alloc_res["status"], f"Exceptions Created: {alloc_res['exceptions_created']}")

    # 4. Verify Detail Records
    d1042 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:8000/api/orders/{ord_1042['id']}").read().decode())
    d1048 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:8000/api/orders/{ord_1048['id']}").read().decode())

    alloc_1042 = d1042["items"][0]["quantity_allocated"]
    req_1042 = d1042["items"][0]["quantity_requested"]
    status_1042 = d1042["order"]["status"]

    alloc_1048 = d1048["items"][0]["quantity_allocated"]
    status_1048 = d1048["order"]["status"]

    print(f"-> ORD-1042 Allocation: {alloc_1042}/{req_1042} units (Status: {status_1042})")
    print(f"-> ORD-1048 Allocation: {alloc_1048} units (Status: {status_1048})")
    print(f"-> Shortage Exceptions on ORD-1042: {len(d1042['exceptions'])}")

    assert alloc_1042 == 7, f"Expected 7 units allocated to 1042, got {alloc_1042}"
    assert status_1042 == "Partially Allocated"
    assert alloc_1048 == 0, f"Expected 0 units allocated to 1048, got {alloc_1048}"
    assert status_1048 == "Awaiting Allocation"
    assert len(d1042["exceptions"]) >= 1

    # 5. Verify Dashboard Metrics reflect the change
    metrics = json.loads(urllib.request.urlopen("http://127.0.0.1:8000/api/dashboard").read().decode())
    print(f"-> Live Dashboard Metrics: Health Score = {metrics['warehouse_health_score']}%, Low Stock SKUs = {metrics['low_stock_count']}, Open Exceptions = {metrics['open_exceptions_count']}")

    print("============================================")
    print("ALL LIVE API CHECKS PASSED WITH 100% SUCCESS!")
    print("============================================")

if __name__ == "__main__":
    test_live_api()
