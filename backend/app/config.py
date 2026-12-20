import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is not set. Copy backend/.env.example to backend/.env and configure it."
    )

# Neon/Vercel may provide postgres:// or postgresql://; SQLAlchemy needs postgresql+psycopg:// for psycopg 3.
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

# Demonstration seed credentials (loaded from environment variables, never hardcoded)
DEMO_COORDINATOR_USERNAME = os.getenv("DEMO_COORDINATOR_USERNAME", "").strip()
DEMO_COORDINATOR_PASSWORD = os.getenv("DEMO_COORDINATOR_PASSWORD", "")
DEMO_VIEWER_USERNAME = os.getenv("DEMO_VIEWER_USERNAME", "").strip()
DEMO_VIEWER_PASSWORD = os.getenv("DEMO_VIEWER_PASSWORD", "")

# JWT configuration (loaded from environment variables, never hardcoded)
JWT_SECRET = os.getenv("JWT_SECRET", "").strip()
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_MINUTES = int(os.getenv("JWT_EXPIRATION_MINUTES", "60"))
