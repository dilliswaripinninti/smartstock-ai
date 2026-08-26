import datetime
import json
from sqlalchemy.orm import Session
from app.models.entities import (
    User, Product, Order, OrderItem, InventoryTransaction,
    PickingTask, PackingTask, QCCheck, Dispatch,
    WarehouseException, Decision, Notification, ActivityLog,
    ReorderRecommendation, Bottleneck
)
from app.services.priority_engine import calculate_order_priority

def seed_database_if_empty(db: Session):
    # Check if products or orders exist
    if db.query(Product).count() > 0 or db.query(Order).count() > 0:
        return  # Do not overwrite existing data

    now = datetime.datetime.utcnow()

    # 1. Users
    users = [
        User(name="Alex Chen", email="alex.chen@smartstock.ai", role="manager", avatar="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"),
        User(name="Marcus Cole", email="marcus.c@smartstock.ai", role="picker", avatar="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150"),
        User(name="Elena Rostova", email="elena.r@smartstock.ai", role="packer", avatar="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150"),
        User(name="David Vance", email="david.v@smartstock.ai", role="qc_inspector", avatar="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150"),
        User(name="Sarah Jenkins", email="sarah.j@smartstock.ai", role="dispatcher", avatar="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150"),
    ]
    db.add_all(users)
    db.flush()

    # 2. 30+ Products across categories
    # IMPORTANT: SKU-101 has exact 7 units for Order #1042 demo scenario!
    products = [
        # Demo Critical Product
        Product(sku="SKU-101", name="RoboGrip Industrial Barcode Scanner", category="Electronics", location="A-01-1", quantity=7, reserved_qty=0, damaged_qty=0, reorder_point=15, reorder_qty=50, avg_daily_demand=8.0, unit_cost=145.0, unit_price=299.0, weight_kg=0.85, status="critical"),
        Product(sku="SKU-221", name="AeroCore Micro Thermal Printer", category="Electronics", location="A-02-3", quantity=4, reserved_qty=0, damaged_qty=0, reorder_point=20, reorder_qty=50, avg_daily_demand=8.0, unit_cost=85.0, unit_price=175.0, weight_kg=1.2, status="critical"),
        Product(sku="SKU-103", name="TitanShield Heavy Duty Conveyor Roller", category="Industrial", location="B-04-2", quantity=45, reserved_qty=10, damaged_qty=0, reorder_point=20, reorder_qty=60, avg_daily_demand=6.5, unit_cost=65.0, unit_price=140.0, weight_kg=4.5, status="healthy"),
        Product(sku="SKU-104", name="OptiPulse LiDAR Range Sensor", category="Electronics", location="A-03-1", quantity=3, reserved_qty=0, damaged_qty=1, reorder_point=12, reorder_qty=30, avg_daily_demand=4.0, unit_cost=210.0, unit_price=450.0, weight_kg=0.3, status="critical"),
        Product(sku="SKU-105", name="QuantumPack Self-Sealing Polybags (1000pk)", category="Packaging", location="C-01-4", quantity=120, reserved_qty=25, damaged_qty=0, reorder_point=50, reorder_qty=200, avg_daily_demand=25.0, unit_cost=18.0, unit_price=42.0, weight_kg=6.0, status="healthy"),
        Product(sku="SKU-106", name="ErgoLift Pneumatic Pallet Jack", category="Industrial", location="D-01-1", quantity=8, reserved_qty=2, damaged_qty=0, reorder_point=5, reorder_qty=10, avg_daily_demand=1.2, unit_cost=550.0, unit_price=1100.0, weight_kg=45.0, status="healthy"),
        Product(sku="SKU-107", name="VisiGlow Hi-Vis Warehouse Vest (L)", category="Apparel", location="C-03-2", quantity=85, reserved_qty=12, damaged_qty=2, reorder_point=30, reorder_qty=100, avg_daily_demand=7.0, unit_cost=9.5, unit_price=24.0, weight_kg=0.25, status="healthy"),
        Product(sku="SKU-108", name="BioPure Sterile Cleanroom Gloves (Box/100)", category="Health & Safety", location="C-02-1", quantity=0, reserved_qty=0, damaged_qty=0, reorder_point=40, reorder_qty=150, avg_daily_demand=18.0, unit_cost=12.0, unit_price=29.0, weight_kg=0.9, status="out_of_stock"),
        Product(sku="SKU-109", name="HyperDrive Brushless AGV Wheel Motor", category="Industrial", location="B-02-4", quantity=14, reserved_qty=4, damaged_qty=0, reorder_point=15, reorder_qty=40, avg_daily_demand=3.0, unit_cost=180.0, unit_price=390.0, weight_kg=3.8, status="low"),
        Product(sku="SKU-110", name="ApexGuard Composite Toe Work Boots (Size 10)", category="Apparel", location="C-04-1", quantity=22, reserved_qty=5, damaged_qty=0, reorder_point=15, reorder_qty=45, avg_daily_demand=2.8, unit_cost=45.0, unit_price=115.0, weight_kg=1.6, status="healthy"),
        Product(sku="SKU-111", name="OmniTag RFID Passive Asset Tags (Roll/500)", category="Electronics", location="A-04-2", quantity=18, reserved_qty=3, damaged_qty=0, reorder_point=25, reorder_qty=80, avg_daily_demand=9.0, unit_cost=32.0, unit_price=79.0, weight_kg=0.7, status="low"),
        Product(sku="SKU-112", name="SafeLock Industrial Pallet Strapping (1000m)", category="Packaging", location="C-01-2", quantity=40, reserved_qty=8, damaged_qty=0, reorder_point=20, reorder_qty=60, avg_daily_demand=4.5, unit_cost=28.0, unit_price=64.0, weight_kg=12.0, status="healthy"),
        Product(sku="SKU-113", name="CryoShield Cold-Storage Thermal Gloves", category="Health & Safety", location="C-02-3", quantity=6, reserved_qty=0, damaged_qty=2, reorder_point=15, reorder_qty=50, avg_daily_demand=3.2, unit_cost=16.0, unit_price=38.0, weight_kg=0.35, status="critical"),
        Product(sku="SKU-114", name="SmartScale Bluetooth Forklift Weighing Pad", category="Industrial", location="D-02-2", quantity=5, reserved_qty=1, damaged_qty=0, reorder_point=4, reorder_qty=12, avg_daily_demand=0.8, unit_cost=420.0, unit_price=890.0, weight_kg=18.5, status="healthy"),
        Product(sku="SKU-115", name="FlexTape Reinforced Kraft Packing Tape", category="Packaging", location="C-01-1", quantity=95, reserved_qty=15, damaged_qty=0, reorder_point=40, reorder_qty=120, avg_daily_demand=14.0, unit_cost=4.2, unit_price=11.5, weight_kg=0.4, status="healthy"),
        Product(sku="SKU-116", name="DuraBeam Industrial LED High-Bay Light 200W", category="Industrial", location="B-05-1", quantity=28, reserved_qty=6, damaged_qty=1, reorder_point=15, reorder_qty=40, avg_daily_demand=2.5, unit_cost=58.0, unit_price=135.0, weight_kg=4.2, status="healthy"),
        Product(sku="SKU-117", name="ScanMaster Ring Wearable 2D Scanner", category="Electronics", location="A-01-3", quantity=11, reserved_qty=2, damaged_qty=0, reorder_point=15, reorder_qty=35, avg_daily_demand=3.5, unit_cost=110.0, unit_price=245.0, weight_kg=0.15, status="low"),
        Product(sku="SKU-118", name="PowerCell LiFePO4 AGV Battery Module 24V", category="Electronics", location="A-05-1", quantity=4, reserved_qty=1, damaged_qty=0, reorder_point=8, reorder_qty=20, avg_daily_demand=1.5, unit_cost=340.0, unit_price=720.0, weight_kg=14.0, status="critical"),
        Product(sku="SKU-119", name="ShockWatch Impact Indicator Labels (100pk)", category="Packaging", location="C-03-4", quantity=65, reserved_qty=10, damaged_qty=0, reorder_point=30, reorder_qty=80, avg_daily_demand=8.0, unit_cost=22.0, unit_price=54.0, weight_kg=0.5, status="healthy"),
        Product(sku="SKU-120", name="PureAir HEPA Filter Cartridge for Cleanroom", category="Health & Safety", location="C-02-4", quantity=16, reserved_qty=2, damaged_qty=0, reorder_point=20, reorder_qty=50, avg_daily_demand=4.0, unit_cost=42.0, unit_price=98.0, weight_kg=1.8, status="low"),
        Product(sku="SKU-121", name="HeavyGrip Nitrile Coated Grip Gloves (M)", category="Apparel", location="C-04-3", quantity=140, reserved_qty=20, damaged_qty=5, reorder_point=60, reorder_qty=200, avg_daily_demand=22.0, unit_cost=3.5, unit_price=8.9, weight_kg=0.1, status="healthy"),
        Product(sku="SKU-122", name="RapidCharge Dual Station Dock for Scanners", category="Electronics", location="A-02-1", quantity=12, reserved_qty=3, damaged_qty=0, reorder_point=10, reorder_qty=25, avg_daily_demand=2.0, unit_cost=75.0, unit_price=160.0, weight_kg=1.1, status="healthy"),
        Product(sku="SKU-123", name="EZ-Glide Anti-Static Conveyor Belt (50m)", category="Industrial", location="B-03-2", quantity=2, reserved_qty=0, damaged_qty=0, reorder_point=6, reorder_qty=15, avg_daily_demand=1.0, unit_cost=310.0, unit_price=680.0, weight_kg=28.0, status="critical"),
        Product(sku="SKU-124", name="HydroBarrier Waterproof Outer Jacket (XL)", category="Apparel", location="C-03-1", quantity=35, reserved_qty=4, damaged_qty=0, reorder_point=15, reorder_qty=40, avg_daily_demand=3.0, unit_cost=38.0, unit_price=92.0, weight_kg=0.75, status="healthy"),
        Product(sku="SKU-125", name="SpillHero Chemical Spill Response Kit 50L", category="Health & Safety", location="D-03-1", quantity=9, reserved_qty=1, damaged_qty=0, reorder_point=10, reorder_qty=25, avg_daily_demand=1.5, unit_cost=85.0, unit_price=190.0, weight_kg=9.5, status="low"),
        Product(sku="SKU-126", name="ThermoTemp Infrared Surface Thermometer", category="Electronics", location="A-03-4", quantity=19, reserved_qty=2, damaged_qty=0, reorder_point=12, reorder_qty=30, avg_daily_demand=2.2, unit_cost=29.0, unit_price=68.0, weight_kg=0.3, status="healthy"),
        Product(sku="SKU-127", name="AirCushion Bubble Wrap Roll (500mm x 100m)", category="Packaging", location="C-01-3", quantity=52, reserved_qty=8, damaged_qty=1, reorder_point=25, reorder_qty=75, avg_daily_demand=7.5, unit_cost=15.0, unit_price=36.0, weight_kg=3.2, status="healthy"),
        Product(sku="SKU-128", name="SteelCore Safety Padlock with Master Key", category="Industrial", location="B-01-2", quantity=44, reserved_qty=6, damaged_qty=0, reorder_point=20, reorder_qty=50, avg_daily_demand=4.0, unit_cost=11.0, unit_price=26.0, weight_kg=0.2, status="healthy"),
        Product(sku="SKU-129", name="ProVoice Noise Cancelling Headset for VoicePick", category="Electronics", location="A-01-4", quantity=15, reserved_qty=3, damaged_qty=0, reorder_point=12, reorder_qty=30, avg_daily_demand=2.5, unit_cost=65.0, unit_price=145.0, weight_kg=0.25, status="healthy"),
        Product(sku="SKU-130", name="FloorLine Heavy-Duty Warehouse Aisle Tape", category="Industrial", location="B-02-1", quantity=38, reserved_qty=5, damaged_qty=0, reorder_point=20, reorder_qty=60, avg_daily_demand=5.0, unit_cost=14.0, unit_price=32.0, weight_kg=1.4, status="healthy"),
    ]
    db.add_all(products)
    db.flush()

    prod_map = {p.sku: p for p in products}

    # 3. 20 Realistic Orders across workflow statuses
    # Scenario: ORD-1042 (10 units SKU-101, Due today, Platinum) vs ORD-1048 (5 units SKU-101, Due in 3 days, Standard)
    orders_data = [
        # Demo Critical Scenario
        {
            "order_number": "ORD-1042",
            "customer_name": "Apex Global Tech Corp",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=5),
            "status": "Awaiting Allocation",
            "shipping_address": "800 Silicon Valley Way, Bldg 4, San Jose, CA",
            "zone_preference": "Zone A",
            "total_value": 2990.0,
            "created_at": now - datetime.timedelta(hours=14),
            "items": [
                {"sku": "SKU-101", "name": "RoboGrip Industrial Barcode Scanner", "qty": 10, "price": 299.0}
            ]
        },
        {
            "order_number": "ORD-1048",
            "customer_name": "Standard Supply Logistics",
            "customer_tier": "Standard",
            "delivery_deadline": now + datetime.timedelta(days=3),
            "status": "Awaiting Allocation",
            "shipping_address": "124 Commerce Park, Austin, TX",
            "zone_preference": "Zone A",
            "total_value": 1495.0,
            "created_at": now - datetime.timedelta(hours=6),
            "items": [
                {"sku": "SKU-101", "name": "RoboGrip Industrial Barcode Scanner", "qty": 5, "price": 299.0}
            ]
        },
        {
            "order_number": "ORD-1035",
            "customer_name": "NorthStar Robotics Inc",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=8),
            "status": "Picking",
            "shipping_address": "450 Automation Drive, Detroit, MI",
            "zone_preference": "Zone B",
            "total_value": 4120.0,
            "created_at": now - datetime.timedelta(hours=18),
            "items": [
                {"sku": "SKU-103", "name": "TitanShield Heavy Duty Conveyor Roller", "qty": 4, "price": 140.0},
                {"sku": "SKU-109", "name": "HyperDrive Brushless AGV Wheel Motor", "qty": 4, "price": 390.0},
                {"sku": "SKU-117", "name": "ScanMaster Ring Wearable 2D Scanner", "qty": 2, "price": 245.0}
            ]
        },
        {
            "order_number": "ORD-1038",
            "customer_name": "Vanguard Precision Medical",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(hours=12),
            "status": "Packing",
            "shipping_address": "92 Medical Center Way, Boston, MA",
            "zone_preference": "Zone C",
            "total_value": 1850.0,
            "created_at": now - datetime.timedelta(hours=10),
            "items": [
                {"sku": "SKU-105", "name": "QuantumPack Self-Sealing Polybags (1000pk)", "qty": 10, "price": 42.0},
                {"sku": "SKU-120", "name": "PureAir HEPA Filter Cartridge for Cleanroom", "qty": 2, "price": 98.0},
                {"sku": "SKU-126", "name": "ThermoTemp Infrared Surface Thermometer", "qty": 2, "price": 68.0}
            ]
        },
        {
            "order_number": "ORD-1039",
            "customer_name": "Metro Distribution Group",
            "customer_tier": "Silver",
            "delivery_deadline": now + datetime.timedelta(hours=16),
            "status": "QC",
            "shipping_address": "1500 Freight Lane, Chicago, IL",
            "zone_preference": "Zone C",
            "total_value": 980.0,
            "created_at": now - datetime.timedelta(hours=8),
            "items": [
                {"sku": "SKU-107", "name": "VisiGlow Hi-Vis Warehouse Vest (L)", "qty": 12, "price": 24.0},
                {"sku": "SKU-110", "name": "ApexGuard Composite Toe Work Boots (Size 10)", "qty": 4, "price": 115.0}
            ]
        },
        {
            "order_number": "ORD-1040",
            "customer_name": "Pacific Freight Logistics",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(hours=20),
            "status": "Ready for Dispatch",
            "shipping_address": "77 Harbor Blvd, Seattle, WA",
            "zone_preference": "Zone D",
            "total_value": 2480.0,
            "created_at": now - datetime.timedelta(hours=15),
            "items": [
                {"sku": "SKU-106", "name": "ErgoLift Pneumatic Pallet Jack", "qty": 2, "price": 1100.0},
                {"sku": "SKU-112", "name": "SafeLock Industrial Pallet Strapping (1000m)", "qty": 4, "price": 64.0}
            ]
        },
        {
            "order_number": "ORD-1041",
            "customer_name": "Amazon Fulfillment Partner #4",
            "customer_tier": "Platinum",
            "delivery_deadline": now - datetime.timedelta(hours=2),
            "status": "Dispatched",
            "shipping_address": "2000 Prime Ave, Nashville, TN",
            "zone_preference": "Zone A",
            "total_value": 3850.0,
            "created_at": now - datetime.timedelta(hours=28),
            "items": [
                {"sku": "SKU-115", "name": "FlexTape Reinforced Kraft Packing Tape", "qty": 15, "price": 11.5},
                {"sku": "SKU-119", "name": "ShockWatch Impact Indicator Labels (100pk)", "qty": 10, "price": 54.0},
                {"sku": "SKU-116", "name": "DuraBeam Industrial LED High-Bay Light 200W", "qty": 6, "price": 135.0}
            ]
        },
        {
            "order_number": "ORD-1043",
            "customer_name": "Helios Energy Systems",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(hours=4),
            "status": "Prioritized",
            "shipping_address": "330 Solar Way, Phoenix, AZ",
            "zone_preference": "Zone A",
            "total_value": 1440.0,
            "created_at": now - datetime.timedelta(hours=7),
            "items": [
                {"sku": "SKU-118", "name": "PowerCell LiFePO4 AGV Battery Module 24V", "qty": 2, "price": 720.0}
            ]
        },
        {
            "order_number": "ORD-1044",
            "customer_name": "Evergreen Supply Chain",
            "customer_tier": "Standard",
            "delivery_deadline": now + datetime.timedelta(days=2),
            "status": "Created",
            "shipping_address": "60 Timber Road, Portland, OR",
            "zone_preference": "Zone C",
            "total_value": 720.0,
            "created_at": now - datetime.timedelta(hours=2),
            "items": [
                {"sku": "SKU-121", "name": "HeavyGrip Nitrile Coated Grip Gloves (M)", "qty": 20, "price": 8.9},
                {"sku": "SKU-127", "name": "AirCushion Bubble Wrap Roll (500mm x 100m)", "qty": 8, "price": 36.0}
            ]
        },
        {
            "order_number": "ORD-1045",
            "customer_name": "Titan Heavy Industries",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(days=1),
            "status": "Allocated",
            "shipping_address": "900 Foundry Road, Pittsburgh, PA",
            "zone_preference": "Zone B",
            "total_value": 1780.0,
            "created_at": now - datetime.timedelta(hours=11),
            "items": [
                {"sku": "SKU-103", "name": "TitanShield Heavy Duty Conveyor Roller", "qty": 6, "price": 140.0},
                {"sku": "SKU-128", "name": "SteelCore Safety Padlock with Master Key", "qty": 6, "price": 26.0}
            ]
        },
        {
            "order_number": "ORD-1046",
            "customer_name": "BioCare Health Network",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=6),
            "status": "Exception",
            "shipping_address": "120 Hospital Way, Atlanta, GA",
            "zone_preference": "Zone C",
            "total_value": 1160.0,
            "created_at": now - datetime.timedelta(hours=19),
            "items": [
                {"sku": "SKU-108", "name": "BioPure Sterile Cleanroom Gloves (Box/100)", "qty": 40, "price": 29.0}
            ]
        },
        {
            "order_number": "ORD-1047",
            "customer_name": "SwiftPack Fulfillment",
            "customer_tier": "Silver",
            "delivery_deadline": now - datetime.timedelta(days=1),
            "status": "Delivered",
            "shipping_address": "55 Velocity Way, Dallas, TX",
            "zone_preference": "Zone C",
            "total_value": 1425.0,
            "created_at": now - datetime.timedelta(days=3),
            "items": [
                {"sku": "SKU-105", "name": "QuantumPack Self-Sealing Polybags (1000pk)", "qty": 15, "price": 42.0},
                {"sku": "SKU-115", "name": "FlexTape Reinforced Kraft Packing Tape", "qty": 10, "price": 11.5}
            ]
        },
        {
            "order_number": "ORD-1049",
            "customer_name": "Quantum Robotics Labs",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=7),
            "status": "Awaiting Allocation",
            "shipping_address": "300 Tech Square, Cambridge, MA",
            "zone_preference": "Zone A",
            "total_value": 3500.0,
            "created_at": now - datetime.timedelta(hours=5),
            "items": [
                {"sku": "SKU-221", "name": "AeroCore Micro Thermal Printer", "qty": 8, "price": 175.0},
                {"sku": "SKU-104", "name": "OptiPulse LiDAR Range Sensor", "qty": 2, "price": 450.0}
            ]
        },
        {
            "order_number": "ORD-1050",
            "customer_name": "Cascade Retail Stores",
            "customer_tier": "Standard",
            "delivery_deadline": now + datetime.timedelta(days=4),
            "status": "Created",
            "shipping_address": "404 Riverfront St, Boise, ID",
            "zone_preference": "Zone C",
            "total_value": 650.0,
            "created_at": now - datetime.timedelta(hours=1),
            "items": [
                {"sku": "SKU-124", "name": "HydroBarrier Waterproof Outer Jacket (XL)", "qty": 4, "price": 92.0},
                {"sku": "SKU-130", "name": "FloorLine Heavy-Duty Warehouse Aisle Tape", "qty": 5, "price": 32.0}
            ]
        },
        {
            "order_number": "ORD-1051",
            "customer_name": "Midwest Assembly Services",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(hours=18),
            "status": "Picking",
            "shipping_address": "810 Factory Circle, Indianapolis, IN",
            "zone_preference": "Zone B",
            "total_value": 1640.0,
            "created_at": now - datetime.timedelta(hours=13),
            "items": [
                {"sku": "SKU-128", "name": "SteelCore Safety Padlock with Master Key", "qty": 10, "price": 26.0},
                {"sku": "SKU-129", "name": "ProVoice Noise Cancelling Headset for VoicePick", "qty": 3, "price": 145.0}
            ]
        },
        {
            "order_number": "ORD-1052",
            "customer_name": "Solaria Automation Tech",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=10),
            "status": "Allocated",
            "shipping_address": "500 Innovation Blvd, Denver, CO",
            "zone_preference": "Zone D",
            "total_value": 2670.0,
            "created_at": now - datetime.timedelta(hours=9),
            "items": [
                {"sku": "SKU-114", "name": "SmartScale Bluetooth Forklift Weighing Pad", "qty": 1, "price": 890.0},
                {"sku": "SKU-106", "name": "ErgoLift Pneumatic Pallet Jack", "qty": 1, "price": 1100.0}
            ]
        },
        {
            "order_number": "ORD-1053",
            "customer_name": "Delta Marine Logistics",
            "customer_tier": "Silver",
            "delivery_deadline": now + datetime.timedelta(days=2),
            "status": "Prioritized",
            "shipping_address": "22 Ocean Gate, New Orleans, LA",
            "zone_preference": "Zone D",
            "total_value": 850.0,
            "created_at": now - datetime.timedelta(hours=4),
            "items": [
                {"sku": "SKU-125", "name": "SpillHero Chemical Spill Response Kit 50L", "qty": 1, "price": 190.0},
                {"sku": "SKU-113", "name": "CryoShield Cold-Storage Thermal Gloves", "qty": 2, "price": 38.0}
            ]
        },
        {
            "order_number": "ORD-1054",
            "customer_name": "Summit Distribution Direct",
            "customer_tier": "Gold",
            "delivery_deadline": now + datetime.timedelta(hours=14),
            "status": "Packing",
            "shipping_address": "720 Peak Road, Salt Lake City, UT",
            "zone_preference": "Zone A",
            "total_value": 1280.0,
            "created_at": now - datetime.timedelta(hours=12),
            "items": [
                {"sku": "SKU-111", "name": "OmniTag RFID Passive Asset Tags (Roll/500)", "qty": 3, "price": 79.0},
                {"sku": "SKU-122", "name": "RapidCharge Dual Station Dock for Scanners", "qty": 3, "price": 160.0}
            ]
        },
        {
            "order_number": "ORD-1055",
            "customer_name": "Liberty Cold Chain Systems",
            "customer_tier": "Platinum",
            "delivery_deadline": now + datetime.timedelta(hours=9),
            "status": "Ready for Dispatch",
            "shipping_address": "140 Frost Way, Minneapolis, MN",
            "zone_preference": "Zone C",
            "total_value": 1950.0,
            "created_at": now - datetime.timedelta(hours=17),
            "items": [
                {"sku": "SKU-113", "name": "CryoShield Cold-Storage Thermal Gloves", "qty": 4, "price": 38.0},
                {"sku": "SKU-110", "name": "ApexGuard Composite Toe Work Boots (Size 10)", "qty": 6, "price": 115.0}
            ]
        },
        {
            "order_number": "ORD-1056",
            "customer_name": "Global Express Hub",
            "customer_tier": "Gold",
            "delivery_deadline": now - datetime.timedelta(hours=1),
            "status": "Dispatched",
            "shipping_address": "900 Airport Freeway, Miami, FL",
            "zone_preference": "Zone A",
            "total_value": 2100.0,
            "created_at": now - datetime.timedelta(hours=22),
            "items": [
                {"sku": "SKU-117", "name": "ScanMaster Ring Wearable 2D Scanner", "qty": 4, "price": 245.0},
                {"sku": "SKU-129", "name": "ProVoice Noise Cancelling Headset for VoicePick", "qty": 2, "price": 145.0}
            ]
        }
    ]

    for ord_info in orders_data:
        score, p_class, reasons, _ = calculate_order_priority(
            delivery_deadline=ord_info["delivery_deadline"],
            customer_tier=ord_info["customer_tier"],
            created_at=ord_info["created_at"],
            is_high_risk_zone=ord_info["zone_preference"] in ["Zone B", "Zone D"],
            now=now
        )

        order_obj = Order(
            order_number=ord_info["order_number"],
            customer_name=ord_info["customer_name"],
            customer_tier=ord_info["customer_tier"],
            delivery_deadline=ord_info["delivery_deadline"],
            priority_level=p_class,
            priority_score=score,
            priority_reason="; ".join(reasons),
            status=ord_info["status"],
            shipping_address=ord_info["shipping_address"],
            zone_preference=ord_info["zone_preference"],
            total_value=ord_info["total_value"],
            created_at=ord_info["created_at"],
            updated_at=ord_info["created_at"]
        )
        db.add(order_obj)
        db.flush()

        for item_data in ord_info["items"]:
            prod = prod_map.get(item_data["sku"])
            if prod:
                is_alloc = ord_info["status"] in ["Allocated", "Picking", "Packing", "QC", "Ready for Dispatch", "Dispatched", "Delivered"]
                alloc_qty = item_data["qty"] if is_alloc else 0
                item_obj = OrderItem(
                    order_id=order_obj.id,
                    product_id=prod.id,
                    sku=prod.sku,
                    product_name=prod.name,
                    quantity_requested=item_data["qty"],
                    quantity_allocated=alloc_qty,
                    quantity_picked=alloc_qty if ord_info["status"] in ["Packing", "QC", "Ready for Dispatch", "Dispatched", "Delivered"] else 0,
                    quantity_packed=alloc_qty if ord_info["status"] in ["QC", "Ready for Dispatch", "Dispatched", "Delivered"] else 0,
                    unit_price=item_data["price"],
                    status="allocated" if is_alloc else "pending"
                )
                db.add(item_obj)

        # Create linked tasks based on status
        if ord_info["status"] in ["Picking", "Packing", "QC", "Ready for Dispatch", "Dispatched", "Delivered"]:
            route_json = json.dumps(["A1", "A4", "B2", "B7", "C3"])
            is_completed = ord_info["status"] != "Picking"
            pt = PickingTask(
                order_id=order_obj.id,
                picker_name="Marcus Cole (Zone Lead)",
                zone=ord_info["zone_preference"],
                optimized_route=route_json,
                estimated_distance_m=115.0,
                estimated_duration_min=5.8,
                status="completed" if is_completed else "in_progress",
                started_at=ord_info["created_at"] + datetime.timedelta(minutes=30),
                completed_at=ord_info["created_at"] + datetime.timedelta(minutes=55) if is_completed else None
            )
            db.add(pt)

        if ord_info["status"] in ["Packing", "QC", "Ready for Dispatch", "Dispatched", "Delivered"]:
            is_completed = ord_info["status"] != "Packing"
            pk = PackingTask(
                order_id=order_obj.id,
                packer_name="Elena Rostova (Station 3)",
                packaging_type="Standard Reinforced Box",
                items_verified=True,
                status="completed" if is_completed else "in_progress",
                started_at=ord_info["created_at"] + datetime.timedelta(minutes=60),
                completed_at=ord_info["created_at"] + datetime.timedelta(minutes=75) if is_completed else None
            )
            db.add(pk)

        if ord_info["status"] in ["QC", "Ready for Dispatch", "Dispatched", "Delivered"]:
            is_completed = ord_info["status"] != "QC"
            qc = QCCheck(
                order_id=order_obj.id,
                inspector_name="David Vance (QC Lead)",
                sku_match=True,
                qty_match=True,
                no_damage=True,
                packaging_ok=True,
                label_verified=True,
                status="passed",
                notes="Automated barcode scan verified. Passed 5-point quality checklist.",
                checked_at=ord_info["created_at"] + datetime.timedelta(minutes=80)
            )
            db.add(qc)

        if ord_info["status"] in ["Ready for Dispatch", "Dispatched", "Delivered"]:
            is_disp = ord_info["status"] in ["Dispatched", "Delivered"]
            disp = Dispatch(
                order_id=order_obj.id,
                carrier="FedEx Priority Freight",
                tracking_number=f"TRK-FDX-{ord_info['order_number'].replace('ORD-', '')}-9928",
                dispatch_status=ord_info["status"].lower().replace(" ", "_"),
                dispatched_at=ord_info["created_at"] + datetime.timedelta(minutes=95) if is_disp else None,
                estimated_delivery=ord_info["delivery_deadline"],
                actual_delivery=ord_info["delivery_deadline"] if ord_info["status"] == "Delivered" else None
            )
            db.add(disp)

        # Add Activity Log
        log = ActivityLog(
            order_id=order_obj.id,
            entity_type="Order",
            entity_id=order_obj.order_number,
            action=f"Order Status: {order_obj.status}",
            description=f"Order {order_obj.order_number} initialized with Priority Score {order_obj.priority_score} ({order_obj.priority_level}).",
            performed_by="System"
        )
        db.add(log)

    # 4. Warehouse Exceptions
    exceptions = [
        WarehouseException(
            exception_code="EXC-SHORT-1046-SKU108",
            order_id=11,  # ORD-1046
            product_id=prod_map["SKU-108"].id,
            exception_type="Stock Shortage",
            severity="Critical",
            problem="Complete stockout of BioPure Sterile Cleanroom Gloves (SKU-108) for Platinum SLA Order ORD-1046.",
            evidence="Required: 40 boxes | Available Stock: 0 boxes | Supplier Lead Time: 48 hours.",
            recommended_decision="Split order fulfillment: transfer 20 units from Secondary Depot B, stage emergency PO #8892 for 150 units with Vendor Priority.",
            status="open"
        ),
        WarehouseException(
            exception_code="EXC-DMG-SKU104-001",
            product_id=prod_map["SKU-104"].id,
            exception_type="Damaged Item",
            severity="High",
            problem="1 unit of OptiPulse LiDAR Sensor (SKU-104) flagged with optical sensor casing hairline fracture during cycle count.",
            evidence="Optical alignment report: Error code E-42. Visual photo ID verified by QC lead.",
            recommended_decision="Quarantine 1 unit in Damaged Bay. Write down inventory balance and submit RMA warranty claim to OEM manufacturer.",
            status="open"
        ),
        WarehouseException(
            exception_code="EXC-DELAY-ZONEB-094",
            exception_type="Picking Delay",
            severity="Medium",
            problem="Zone B picking queue latency exceeded 8.4 minutes (+71% vs warehouse standard baseline).",
            evidence="Aisle B2 and B7 bottleneck caused by simultaneous wave picking of heavy conveyor rollers.",
            recommended_decision="Dynamic labor rebalancing: temporarily assign 2 roving pickers from Zone D to Zone B.",
            status="open"
        )
    ]
    db.add_all(exceptions)

    # 5. AI Operational Decisions (Spotlight record for the AI Decision Center)
    decisions = [
        Decision(
            decision_type="allocation_override",
            title="CRITICAL: Allocation Priority for SKU-101 (Order #1042 vs #1048)",
            context_data=json.dumps({
                "product_sku": "SKU-101",
                "available_units": 7,
                "competing_orders": [
                    {"order_number": "ORD-1042", "priority_score": 94, "demanded": 10, "customer_tier": "Platinum"},
                    {"order_number": "ORD-1048", "priority_score": 62, "demanded": 5, "customer_tier": "Standard"}
                ]
            }),
            reasoning="Allocate 7 units to Order #1042 because it has the highest priority (Score: 94) and earliest delivery deadline (due today). Create replenishment exception for the remaining 3 units.",
            applied_by="SmartStock AI Priority Engine",
            is_applied=False
        ),
        Decision(
            decision_type="picker_reassignment",
            title="Zone B Pick Wave Throughput Optimization",
            context_data=json.dumps({"zone": "Zone B", "current_latency_min": 8.4, "target_min": 4.9}),
            reasoning="Move 2 pickers from Zone D to Zone B during peak hours to eliminate heavy goods aisle congestion.",
            applied_by="Bottleneck Intelligence Engine",
            is_applied=True,
            applied_at=now - datetime.timedelta(hours=2)
        )
    ]
    db.add_all(decisions)

    # 6. Bottlenecks
    bottlenecks = [
        Bottleneck(
            zone="Zone B",
            stage="Picking",
            avg_duration_min=8.4,
            warehouse_avg_min=4.9,
            variance_pct=71.4,
            severity="High",
            recommendation="Move 2 pickers from Zone D to Zone B during peak hours to eliminate heavy goods aisle congestion.",
            is_active=True
        ),
        Bottleneck(
            zone="Zone C",
            stage="Packing",
            avg_duration_min=6.8,
            warehouse_avg_min=5.1,
            variance_pct=33.3,
            severity="Medium",
            recommendation="Open secondary packing station C-2 for oversized freight.",
            is_active=True
        )
    ]
    db.add_all(bottlenecks)

    # 7. Reorder Recommendations
    reorder_recs = [
        ReorderRecommendation(
            product_id=prod_map["SKU-101"].id,
            sku="SKU-101",
            product_name=prod_map["SKU-101"].name,
            current_stock=7,
            reorder_point=15,
            suggested_reorder_qty=50,
            days_until_stockout=0.9,
            status="pending"
        ),
        ReorderRecommendation(
            product_id=prod_map["SKU-221"].id,
            sku="SKU-221",
            product_name=prod_map["SKU-221"].name,
            current_stock=4,
            reorder_point=20,
            suggested_reorder_qty=50,
            days_until_stockout=0.5,
            status="pending"
        ),
        ReorderRecommendation(
            product_id=prod_map["SKU-108"].id,
            sku="SKU-108",
            product_name=prod_map["SKU-108"].name,
            current_stock=0,
            reorder_point=40,
            suggested_reorder_qty=150,
            days_until_stockout=0.0,
            status="pending"
        )
    ]
    db.add_all(reorder_recs)

    # 8. Notifications
    notifications = [
        Notification(
            title="CRITICAL: SKU-101 Inventory Shortage Conflict",
            message="Order #1042 demands 10 units of SKU-101 with only 7 available. AI recommends partial priority allocation.",
            severity="critical",
            category="order",
            action_url="/allocation?order=ORD-1042"
        ),
        Notification(
            title="WARNING: SKU-221 Predicted to Stock Out",
            message="SKU-221 (AeroCore Thermal Printer) current stock is 4 units (Reorder Point: 20). Stockout predicted in ~0.5 days.",
            severity="warning",
            category="inventory",
            action_url="/inventory?sku=SKU-221"
        ),
        Notification(
            title="ALERT: Zone B Picking Latency Spike (+71%)",
            message="Average wave picking time in Zone B rose to 8.4 mins. Recommended: reassign 2 pickers from Zone D.",
            severity="warning",
            category="bottleneck",
            action_url="/analytics"
        )
    ]
    db.add_all(notifications)

    db.commit()

def reset_and_reseed_database(db: Session):
    """
    Clears all tables and re-seeds with the canonical realistic dataset.
    """
    # Delete child tables first
    db.query(ActivityLog).delete()
    db.query(Notification).delete()
    db.query(Decision).delete()
    db.query(WarehouseException).delete()
    db.query(Dispatch).delete()
    db.query(QCCheck).delete()
    db.query(PackingTask).delete()
    db.query(PickingTask).delete()
    db.query(InventoryTransaction).delete()
    db.query(ReorderRecommendation).delete()
    db.query(Bottleneck).delete()
    db.query(OrderItem).delete()
    db.query(Order).delete()
    db.query(Product).delete()
    db.query(User).delete()
    db.commit()

    seed_database_if_empty(db)

