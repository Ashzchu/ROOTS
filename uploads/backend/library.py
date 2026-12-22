"""Library-only migration and public queries, using the application's database."""
import hashlib
import json
import unicodedata
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, Query, Response
from sqlalchemy import Column, Integer, MetaData, String, Table, func, select
from sqlalchemy.dialects.sqlite import insert

from . import db

router = APIRouter(prefix="/api/library")
resources = Table(
    "library_resources", MetaData(),
    Column("id", String, primary_key=True),
    Column("source", String, nullable=False),
    Column("original_id", Integer, nullable=False),
    Column("zone", String, index=True, nullable=False),
    Column("position", Integer, nullable=False),
    Column("title", String, index=True, nullable=False),
    Column("city", String, nullable=False),
    Column("region", String, nullable=False),
    Column("country", String, nullable=False),
    Column("type", String, index=True, nullable=False),
    Column("link", String, nullable=False),
    Column("keywords", String, index=True, nullable=False),
    Column("revision", String, index=True, nullable=False),
)
c = resources.c
fields = [c.id, c.zone, c.title, c.city, c.region, c.country, c.type, c.link]


def normalize(value):
    return "".join(ch for ch in unicodedata.normalize("NFKD", value.casefold())
                   if not unicodedata.combining(ch))


@lru_cache(maxsize=1)
def prepare(engine):
    # Only the first Library request in a worker checks the deployed snapshot.
    # Keep migration failures isolated from the catalogue and authentication.
    raw = Path(__file__).with_name("library.json").read_bytes()
    revision = hashlib.sha256(raw).hexdigest()
    rows = json.loads(raw)
    zones = {}
    for row in rows:
        row["position"] = zones.setdefault(row["zone"], len(zones))
        row["revision"] = revision
        row["keywords"] = normalize(" ".join(row[k] for k in
            ("title", "zone", "city", "region", "country", "type")))
    if engine.dialect.name == "postgresql":
        from sqlalchemy.dialects.postgresql import insert as upsert
    else:
        upsert = insert
    resources.create(engine, checkfirst=True)
    with engine.begin() as conn:
        count = conn.scalar(select(func.count()).select_from(resources).where(c.revision == revision))
        if count == len(rows):
            return
        # Keep below SQLite's 999-parameter limit. Never delete other resources.
        for start in range(0, len(rows), 60):
            stmt = upsert(resources).values(rows[start:start + 60])
            conn.execute(stmt.on_conflict_do_update(
                index_elements=[c.id],
                set_={col.name: stmt.excluded[col.name] for col in resources.c if col.name != "id"},
                where=c.revision != revision,
            ))


@router.get("/shelves")
def shelves(response: Response):
    engine = db.engine()
    prepare(engine)
    response.headers["Cache-Control"] = "no-store"
    ranked = select(
        c.id, c.position, func.count().over(partition_by=c.zone).label("total"),
        func.row_number().over(partition_by=c.zone, order_by=func.random()).label("rank"),
    ).subquery()
    query = (select(*fields, ranked.c.total).join(ranked, c.id == ranked.c.id)
             .where(ranked.c.rank <= 6).order_by(ranked.c.position, c.zone, ranked.c.rank))
    groups = {}
    with engine.connect() as conn:
        for record in conn.execute(query).mappings():
            item = dict(record)
            total = item.pop("total")
            zone = item["zone"]
            groups.setdefault(zone, dict(zone=zone, total=total, items=[]))["items"].append(item)
        types = conn.scalars(select(c.type).distinct().order_by(c.type)).all()
    return {"shelves": list(groups.values()), "types": types}


@router.get("/search")
def search(q: str = Query("", max_length=200), type: str = Query("", max_length=200),
           offset: int = Query(0, ge=0)):
    engine = db.engine()
    prepare(engine)
    query = select(*fields, func.count().over().label("total"))
    if type:
        query = query.where(c.type == type)
    for word in set(normalize(q).split()):
        query = query.where(c.keywords.contains(word, autoescape=True))
    with engine.connect() as conn:
        rows = conn.execute(query.order_by(c.title, c.id).offset(offset).limit(24)).mappings().all()
        return {"total": rows[0]["total"] if rows else 0,
                "items": [{col.name: row[col.name] for col in fields} for row in rows]}
