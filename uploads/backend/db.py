"""Database layer for the ROOTS backend (reconstructed).

The original project used SQLAlchemy with Turso / local SQLite / Postgres
depending on environment (see pyproject.toml / compose.yaml in the bundle).
This reconstruction keeps that shape: one SQLAlchemy engine whose URL comes
from ``DATABASE_URL``, defaulting to the local demo SQLite database at
``.runtime/demo.sqlite3`` next to the project root — the same demo setup the
bundle's README describes. No pre-existing database was present in the
upload, so the demo database is created fresh on first start and seeded
from ``backend/seed_atlas.json`` (derived from the sibling React frontend's
bundled dataset; see seed.py). Nothing destructive is ever run: tables are
created if absent, and seeding only happens when the items table is empty.
"""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv
from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RUNTIME_DIR = PROJECT_ROOT / ".runtime"
DEMO_DB_PATH = RUNTIME_DIR / "demo.sqlite3"
load_dotenv(PROJECT_ROOT / ".env")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _database_url() -> str | URL:
    url = os.environ.get("DATABASE_URL", "").strip()
    if url:
        if url.startswith("sqlite://") and ":memory:" not in url and url != "sqlite://":
            # Anchor relative sqlite paths to the project root.
            path = url[len("sqlite:///"):] if url.startswith("sqlite:///") else url[len("sqlite://"):]
            if path and not os.path.isabs(path):
                return f"sqlite:///{PROJECT_ROOT / path}"
        return url
    turso_url = os.environ.get("TURSO_DATABASE_URL", "").strip()
    if turso_url:
        endpoint = urlsplit(turso_url)
        if (
            endpoint.scheme not in {"libsql", "https"}
            or not endpoint.hostname
            or endpoint.username
            or endpoint.password
            or endpoint.query
            or endpoint.fragment
            or endpoint.path not in {"", "/"}
        ):
            raise RuntimeError("TURSO_DATABASE_URL must be a bare libsql:// or https:// endpoint.")
        return URL.create(
            "sqlite+libsql", host=endpoint.hostname, port=endpoint.port, query={"secure": "true"}
        )
    if os.environ.get("VERCEL"):
        raise RuntimeError("Configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN on Vercel.")
    RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{DEMO_DB_PATH}"


class Base(DeclarativeBase):
    pass


def _pk() -> str:
    return Column(String, primary_key=True, default=lambda: uuid.uuid4().hex)


class User(Base):
    __tablename__ = "users"
    id = _pk()
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True, index=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="contributor")  # contributor|steward|programmer
    created_at = Column(String, nullable=False, default=_now)


class Session(Base):
    __tablename__ = "sessions"
    id = Column(String, primary_key=True)  # sha256 of the cookie token
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(String, nullable=False, default=_now)
    expires_at = Column(String, nullable=False)


class Place(Base):
    __tablename__ = "places"
    id = Column(String, primary_key=True)  # slug, e.g. "bolpur-birbhum"
    name = Column(String, nullable=False)
    kind = Column(String, nullable=False, default="Settlement")
    fictional = Column(Boolean, nullable=False, default=False)
    district = Column(String, nullable=False, default="")
    state = Column(String, nullable=False, default="")
    country = Column(String, nullable=False, default="")
    summary = Column(Text, nullable=False, default="")
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)


class Item(Base):
    __tablename__ = "items"
    id = _pk()
    folio = Column(String, nullable=False, default="")
    title = Column(String, nullable=False)
    excerpt = Column(Text, nullable=False, default="")
    category = Column(String, nullable=False, default="uncategorised")
    category_source = Column(String, nullable=False, default="auto")  # manual|auto
    category_confidence = Column(Float, nullable=True)
    place_id = Column(String, ForeignKey("places.id"), nullable=False, index=True)
    year = Column(Integer, nullable=False, default=2026)
    view_count = Column(Integer, nullable=False, default=0)
    corroborated = Column(Boolean, nullable=False, default=False)
    # Editorial contributor metadata (seed data only; JSON list of
    # {id,name,kind,place,credit,attribution}). Null for community items.
    contributors_json = Column(Text, nullable=True)
    created_at = Column(String, nullable=False, default=_now)
    updated_at = Column(String, nullable=False, default=_now, onupdate=_now)


class Account(Base):
    """A published telling attached to an item."""
    __tablename__ = "accounts"
    id = _pk()
    item_id = Column(String, ForeignKey("items.id"), nullable=False, index=True)
    title = Column(String, nullable=False, default="")
    text = Column(Text, nullable=False, default="")
    language = Column(String, nullable=False, default="en")
    source_type = Column(String, nullable=False, default="oral")
    source_label = Column(String, nullable=True)  # private donor-group alias, used by Witness Lens
    relation = Column(String, nullable=False, default="supports")  # supports|disagrees
    attribution = Column(String, nullable=True)
    evidence_url = Column(String, nullable=True)
    place = Column(String, nullable=True)  # where this telling is current (version accounts)
    published = Column(Boolean, nullable=False, default=True)
    created_at = Column(String, nullable=False, default=_now)


class Contribution(Base):
    """A submitted account moving through review."""
    __tablename__ = "contributions"
    id = _pk()
    # Imported archive contributions may predate contributor accounts.
    author_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    place_id = Column(String, ForeignKey("places.id"), nullable=False, index=True)
    story_id = Column(String, ForeignKey("items.id"), nullable=True)
    replaces_id = Column(String, nullable=True)
    title = Column(String, nullable=False)
    text = Column(Text, nullable=False)
    category = Column(String, nullable=False, default="uncategorised")
    category_source = Column(String, nullable=False, default="auto")
    category_confidence = Column(Float, nullable=True)
    language = Column(String, nullable=False, default="en")
    source_type = Column(String, nullable=False, default="unknown")
    source_label = Column(String, nullable=True)
    evidence_url = Column(String, nullable=True)
    attribution = Column(String, nullable=True)
    attribution_consent = Column(Boolean, nullable=False, default=False)
    visibility = Column(String, nullable=False, default="public")  # public|restricted
    sensitive = Column(Boolean, nullable=False, default=False)
    consent = Column(Boolean, nullable=False, default=False)
    status = Column(String, nullable=False, default="pending", index=True)
    # pending|request_changes|approved|restricted|rejected|withdrawn
    created_at = Column(String, nullable=False, default=_now)
    updated_at = Column(String, nullable=False, default=_now, onupdate=_now)


class Review(Base):
    __tablename__ = "reviews"
    id = _pk()
    contribution_id = Column(String, ForeignKey("contributions.id"), nullable=False, index=True)
    steward_id = Column(String, ForeignKey("users.id"), nullable=True)
    decision = Column(String, nullable=False)
    reason = Column(String, nullable=False, default="")
    at = Column(String, nullable=False, default=_now)


class Request(Base):
    """Correction / removal / report tickets."""
    __tablename__ = "requests"
    id = _pk()
    kind = Column(String, nullable=False, default="report")
    status = Column(String, nullable=False, default="open", index=True)  # open|dismissed|unpublished|resolved
    message = Column(Text, nullable=False, default="")
    response = Column(Text, nullable=True)
    account_id = Column(String, nullable=True)
    item_id = Column(String, nullable=True)
    reported_by = Column(String, nullable=True)
    created_at = Column(String, nullable=False, default=_now)
    resolved_at = Column(String, nullable=True)
    resolved_by = Column(String, nullable=True)


class ItemVersion(Base):
    __tablename__ = "item_versions"
    id = _pk()
    item_id = Column(String, ForeignKey("items.id"), nullable=False, index=True)
    version = Column(Integer, nullable=False)
    at = Column(String, nullable=False, default=_now)
    account_ids = Column(Text, nullable=False, default="[]")  # JSON list
    corroborated = Column(Boolean, nullable=False, default=False)


class StoryLink(Base):
    __tablename__ = "story_links"
    id = _pk()
    a_id = Column(String, ForeignKey("items.id"), nullable=False, index=True)
    b_id = Column(String, ForeignKey("items.id"), nullable=False, index=True)
    type = Column(String, nullable=False, default="related")


class SubmissionKey(Base):
    """Idempotency ledger preventing duplicate contribution rows."""
    __tablename__ = "submission_keys"
    id = Column(String, primary_key=True)  # f"{user_id}:{client_request_id}"
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    contribution_id = Column(String, ForeignKey("contributions.id"), nullable=False, index=True)
    created_at = Column(String, nullable=False, default=_now)


_engine = None
_Session = None


def engine():
    global _engine, _Session
    if _engine is None:
        url = make_url(_database_url())
        if url.drivername == "sqlite+libsql" and url.host:
            token = os.environ.get("TURSO_AUTH_TOKEN", "").strip()
            if not token:
                raise RuntimeError("TURSO_AUTH_TOKEN is required for a remote Turso database.")
            _engine = create_engine(url, connect_args={"auth_token": token}, pool_pre_ping=True)
        elif url.get_backend_name() == "sqlite":
            _engine = create_engine(url, connect_args={"check_same_thread": False})
        else:
            _engine = create_engine(
                url, poolclass=StaticPool if url.database == ":memory:" else None
            )
        _Session = sessionmaker(bind=_engine, expire_on_commit=False)
    return _engine


def session_factory():
    engine()
    return _Session


def init_db() -> None:
    database = engine()
    if provider_name() == "turso":
        with database.connect() as connection:
            rows = connection.exec_driver_sql(
                "SELECT s.name, p.name FROM sqlite_schema AS s "
                "JOIN pragma_table_info(s.name) AS p "
                "WHERE s.type = 'table' AND substr(s.name, 1, 7) <> 'sqlite_'"
            )
            columns_by_table = {}
            for table, column in rows:
                columns_by_table.setdefault(table, set()).add(column)
        managed_tables = Base.metadata.tables
        if columns_by_table and (
            not columns_by_table.keys() & managed_tables.keys()
            or any(
                not set(managed_tables[table].columns.keys()).issubset(columns)
                for table, columns in columns_by_table.items()
                if table in managed_tables
            )
        ):
            raise RuntimeError("The Turso database schema is incompatible with this ROOTS backend.")
    Base.metadata.create_all(database)


def provider_name() -> str:
    url = make_url(_database_url())
    if url.get_backend_name() == "postgresql":
        return "postgres"
    if url.drivername == "sqlite+libsql":
        return "turso"
    return "sqlite"
