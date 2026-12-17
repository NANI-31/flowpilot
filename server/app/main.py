import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pymongo.errors import PyMongoError

from app.api.routes_approvals import router as approvals_router
from app.api.routes_audit import router as audit_router
from app.api.routes_auth import router as auth_router
from app.api.routes_executions import router as executions_router
from app.api.routes_health import router as health_router
from app.api.routes_tools import router as tools_router
from app.api.routes_workflows import router as workflows_router
from app.core.config import settings
from app.core.db import close_mongo_connection, connect_to_mongo

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Connect to MongoDB Atlas on startup and close the client on shutdown."""
    try:
        await connect_to_mongo()
    except (PyMongoError, OSError, ValueError) as exc:
        logger.warning("MongoDB startup connection warning: %s", exc)
    yield
    await close_mongo_connection()


app = FastAPI(
    title="FlowPilot API",
    version="0.2.0",
    description="Unified FastAPI + LangGraph backend for governed AI workflow automation.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(tools_router, prefix="/api/v1")
app.include_router(workflows_router, prefix="/api/v1")
app.include_router(executions_router, prefix="/api/v1")
app.include_router(approvals_router, prefix="/api/v1")
app.include_router(audit_router, prefix="/api/v1")
