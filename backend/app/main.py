from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import models  # noqa: F401 - ensures models are registered on Base.metadata
from app.config import CORS_ORIGINS
from app.controllers.auth_controller import router as auth_router
from app.controllers.constituency_controller import router as constituency_router
from app.controllers.grievance_controller import router as grievance_router
from app.database import Base, engine, is_sqlite


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables automatically only for local SQLite development.
    # For PostgreSQL/Neon, run seed.py once explicitly instead of DDL on serverless cold starts.
    if is_sqlite:
        Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Constituency Operations & Field Grievance API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return HTTP 400 instead of FastAPI's default 422 for validation errors."""
    errors = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        msg = err.get("msg", "Invalid value")
        errors.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(
        status_code=400,
        content={
            "detail": "Request validation failed.",
            "errors": errors,
        },
    )


app.include_router(auth_router)
app.include_router(constituency_router)
app.include_router(grievance_router)
