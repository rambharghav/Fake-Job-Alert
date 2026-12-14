import os
from pathlib import Path
from typing import Generator

from fastapi import HTTPException, status
import mysql.connector
from dotenv import load_dotenv
from mysql.connector import Error as MySQLError
from mysql.connector.pooling import MySQLConnectionPool

load_dotenv(Path(__file__).resolve().parent / ".env")

MYSQL_HOST = os.getenv("MYSQL_HOST", "127.0.0.1")
MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
MYSQL_USER = os.getenv("MYSQL_USER", "root")
MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
MYSQL_DB = os.getenv("MYSQL_DB", "fakejob_alert")

_pool: MySQLConnectionPool | None = None


def _get_pool() -> MySQLConnectionPool:
    global _pool
    if _pool is None:
        _pool = MySQLConnectionPool(
            pool_name="fakejob_alert_pool",
            pool_size=8,
            pool_reset_session=True,
            host=MYSQL_HOST,
            port=MYSQL_PORT,
            user=MYSQL_USER,
            password=MYSQL_PASSWORD,
            database=MYSQL_DB,
            charset="utf8mb4",
            use_unicode=True,
        )
    return _pool


def initialize_database() -> None:
    """Create database and tables from init_db.sql if they do not exist."""
    sql_path = Path(__file__).resolve().parent / "init_db.sql"
    sql_script = sql_path.read_text(encoding="utf-8")

    conn = mysql.connector.connect(
        host=MYSQL_HOST,
        port=MYSQL_PORT,
        user=MYSQL_USER,
        password=MYSQL_PASSWORD,
        charset="utf8mb4",
    )
    try:
        cursor = conn.cursor()
        for statement in sql_script.split(";"):
            stmt = statement.strip()
            if stmt:
                cursor.execute(stmt)
        conn.commit()
        cursor.close()
    finally:
        conn.close()


def get_connection():
    """Return a pooled MySQL connection."""
    return _get_pool().get_connection()


def get_db() -> Generator:
    """FastAPI dependency yielding a MySQL connection."""
    conn = None
    try:
        conn = get_connection()
    except MySQLError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection unavailable. Please verify MySQL 8 is running and backend/.env is configured.",
        )
    try:
        yield conn
    finally:
        if conn is not None and conn.is_connected():
            conn.close()


def check_mysql_health() -> tuple[bool, str]:
    """Verify MySQL connectivity without exposing sensitive credentials."""
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        cursor.close()
        return True, "connected"
    except MySQLError:
        return False, "unavailable"
    finally:
        if conn is not None and conn.is_connected():
            conn.close()
