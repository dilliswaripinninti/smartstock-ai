import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base, SessionLocal
from app.models import *  # Ensure all models are registered
from app.services.seed import seed_database_if_empty
from app.api.router import api_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("SmartStockAI")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing SQLite database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        logger.info("Checking and seeding realistic warehouse dataset...")
        seed_database_if_empty(db)
        logger.info("SmartStock AI database ready.")
    finally:
        db.close()
    yield

app = FastAPI(
    title="SmartStock AI - Backend Engine",
    description="Intelligent Warehouse Operations & Order Fulfillment Platform",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api")

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "SmartStock AI Engine",
        "version": "1.0.0"
    }

@app.get("/")
def root():
    return {
        "message": "Welcome to SmartStock AI Backend API. Visit /docs for OpenAPI specifications.",
        "documentation": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
