# SmartStock AI 📦⚡
### *Think Smarter. Fulfill Faster.*

SmartStock AI is an enterprise-grade autonomous warehouse operations and order fulfillment platform. Built on the core operational principle of **Exception → Decision → Resolution**, the platform detects inventory scarcity, optimizes wave picking routes, executes deterministic order priority calculations, isolates What-If simulations, and coordinates multi-carrier dispatches with grounded AI assistance.

---

## 🌟 Key Capabilities & Differentiators

1. **AI Decision Center**: Real-time decision cards with one-click decision execution that updates inventory, resolves allocations, and persists audit logs to SQLite.
2. **Deterministic Priority Engine**: Weighted multi-factor formula:
   $$\text{Score} = (\text{Urgency} \times 0.40) + (\text{Customer Tier SLA} \times 0.25) + (\text{Queue Age} \times 0.15) + (\text{Stock Scarcity} \times 0.10) + (\text{Delivery Risk} \times 0.10)$$
3. **Smart Multi-Order Allocation**: Solves competing demands for scarce SKUs with automated partial fulfillment, shortage exception creation, and EOQ reorder recommendations.
4. **Predictive Stockout Forecasting**: Calculates $\text{Days to Stockout} = \frac{\text{Available Qty}}{\text{Avg Daily Demand}}$ with automated low-stock warnings.
5. **Wave Picking Route Optimizer**: Manhattan TSP waypoint heuristic sequencing (`A1 → A4 → B2 → B7 → C3`) with estimated walking distance and wave duration.
6. **5-Point Quality Control Station**: Gate checks for SKU match, quantity verification, zero damage, packaging integrity, and shipping labels with automated quarantine failure routing.
7. **Exception → Decision → Resolution Lifecycle**: Structured workflow tracking problems, evidence, AI recommendations, and verified operator resolutions.
8. **What-If Warehouse Simulator**: In-memory parametric sandbox testing inventory variations, demand surges, and labor allocations with zero database mutations.
9. **SmartStock Copilot**: Natural language AI assistant grounded in live SQLite database records with deterministic fallback reasoning.
10. **Recharts Operational Telemetry**: Real-time charts for hourly order inflow, status distribution, zone picking latency vs SLA, and catalog health.

---

## 🛠️ Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts
- **Backend**: Python 3.13, FastAPI, SQLAlchemy 2.0, Pydantic, Uvicorn
- **Database**: SQLite (`warehouse.db`) with 15 relational tables & auto-seeding

---

## 🚀 Running the Project

### 1. Start the Backend API (FastAPI)
```powershell
cd backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
The FastAPI API will be available at `http://localhost:8000` (Swagger docs at `http://localhost:8000/docs`).

### 2. Start the Frontend (Vite)
```powershell
cd frontend
npm run dev
```
The Command Center UI will open at `http://localhost:5173`.

---

## 🧪 Automated Testing
Run the comprehensive backend decision engine test suite:
```powershell
cd backend
python tests/test_engines.py
```

---

## 🏆 Critical Demo Scenario for Judges
1. Navigate to the **AI Decision Center** on the Dashboard or **Allocation Center**.
2. **Scenario**: Order `#1042` (Platinum Customer, Delivery Today, Demands 10 units of `SKU-101`) vs Order `#1048` (Standard Customer, Demands 5 units of `SKU-101`) with only **7 units available in stock**.
3. **Execution**: Click **"Apply Decision"**. The Priority Engine awards all 7 units to `#1042` (Partially Allocated), leaves `#1048` in queue, logs a 3-unit Stock Shortage Exception, creates a 50-unit Reorder Recommendation, and records a permanent Decision and Activity Log in SQLite.
