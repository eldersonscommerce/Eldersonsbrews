import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from fastapi import HTTPException
from psycopg.rows import dict_row

BACKEND_ROOT = Path(__file__).resolve().parent
load_dotenv(BACKEND_ROOT / ".env")


def connect():
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("Set DATABASE_URL to the Neon PostgreSQL connection string.")
    return psycopg.connect(url, connect_timeout=8, row_factory=dict_row)


def database():
    try:
        return connect()
    except RuntimeError:
        raise HTTPException(503, "Database connection is not configured.") from None
