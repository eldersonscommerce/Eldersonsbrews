import psycopg

from db import BACKEND_ROOT, connect


def migrate():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(824744610)")
        db.execute("CREATE SCHEMA IF NOT EXISTS eldersons")
        db.execute("""
            CREATE TABLE IF NOT EXISTS eldersons.migrations (
                name TEXT PRIMARY KEY,
                applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        """)
        applied = {row["name"] for row in db.execute("SELECT name FROM eldersons.migrations")}
        for path in sorted((BACKEND_ROOT / "migrations").glob("*.sql")):
            if path.name not in applied:
                db.execute(path.read_text(encoding="utf-8"))
                db.execute("INSERT INTO eldersons.migrations (name) VALUES (%s)", (path.name,))
    print("Database migrations are up to date.")


if __name__ == "__main__":
    try:
        migrate()
    except RuntimeError as error:
        raise SystemExit(str(error)) from None
    except psycopg.Error as error:
        raise SystemExit(f"Database migration failed ({type(error).__name__}).") from None
