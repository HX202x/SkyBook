
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.flights import router as flights_router
from app.api.passengers import router as passengers_router
from app.api.bookings import router as bookings_router
from app.api.payments import router as payments_router

from app.core.config import settings
from app.db import Base, engine

from app.models.user import User  # noqa: F401
from app.models.passenger import Passenger  # noqa: F401
from app.models.booking import Booking  # noqa: F401
from app.models.payment import Payment  # noqa: F401


# ==========================================
# Application Lifecycle
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Development convenience only.
    # Use Alembic migrations in production.
    Base.metadata.create_all(bind=engine)
    yield


# ==========================================
# FastAPI Application
# ==========================================

app = FastAPI(
    title="SkyBook API",
    version="1.0.0",
    description="SkyBook Flight Booking API",
    lifespan=lifespan,
)


# ==========================================
# CORS Configuration
# ==========================================

allowed_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# API Routers
# ==========================================

app.include_router(auth_router)
app.include_router(flights_router)
app.include_router(passengers_router)
app.include_router(bookings_router)
app.include_router(payments_router)


# ==========================================
# System Endpoints
# ==========================================

@app.get("/", tags=["System"])
def root():
    return {
        "name": "SkyBook",
        "status": "running",
    }


@app.get("/health", tags=["System"])
def health():
    return {
        "status": "healthy",
        "service": "skybook-api",
    }
