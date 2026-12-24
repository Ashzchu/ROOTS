"""Publish the Library edition once, preserving all subsequent moderation."""
import hashlib
import json
from functools import lru_cache
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert

from . import db

PREFIX = "library-"
CREDIT = "ROOTS editorial summary"


@lru_cache(maxsize=1)
def edition():
    folder = Path(__file__).parent
    records = json.loads((folder / "library.json").read_text(encoding="utf8"))
    texts = json.loads((folder / "library_entries.json").read_text(encoding="utf8"))
    entries = {}
    for record in records:
        key = record["id"]
        copy = texts[key]
        story_id = PREFIX + key.replace(":", "-")
        if story_id in entries or not copy["summary"].strip() or not copy["body"].strip():
            raise ValueError(f"Invalid library entry {key}")
        entries[story_id] = {**record, **copy}
    if len(entries) != len(texts):
        raise ValueError("Library edition and resources disagree")
    return entries


def metadata(item_id):
    row = edition().get(item_id) if item_id.startswith(PREFIX) else None
    if row:
        return {"zone": row["zone"], "type": row["type"],
                "reference": row.get("reference", row["link"])}
    return None


def _publication_rows(entries):
    places = {}
    items, accounts, contributions, versions = [], [], [], []
    for story_id, row in entries.items():
        location = [row["city"], row["region"], row["country"]]
        place_id = PREFIX + hashlib.sha256(json.dumps(location).encode()).hexdigest()[:24]
        places[place_id] = dict(id=place_id, name=row["city"], state=row["region"],
                                country=row["country"], kind="Library location")
        items.append(dict(id=story_id, folio=row["id"], place_id=place_id, title=row["title"],
                          category=row["category"], category_source="manual", excerpt=row["summary"]))
        account = dict(id=story_id, title=row["title"], source_type="web",
                       evidence_url=row["link"], attribution=CREDIT, language="en")
        full_text = row["summary"] + "\n\n" + row["body"]
        accounts.append(dict(**account, item_id=story_id, text=full_text))
        contributions.append(dict(**account, story_id=story_id, text=full_text,
                                  category=row["category"], category_source="manual",
                                  place_id=place_id, status="approved"))
        versions.append(dict(id=story_id, item_id=story_id, version=1,
                             account_ids=json.dumps([story_id])))
    return [(db.Place, list(places.values())), (db.Item, items), (db.Account, accounts),
            (db.Contribution, contributions), (db.ItemVersion, versions)]


@lru_cache(maxsize=1)
def publish(engine):
    """Stable IDs and a single transaction make simultaneous cold starts safe."""
    entries = edition()
    if engine.dialect.name == "postgresql":
        from sqlalchemy.dialects.postgresql import insert as upsert
    else:
        upsert = insert
    with engine.begin() as conn:
        present = conn.scalar(select(func.count()).select_from(db.ItemVersion)
                              .where(db.ItemVersion.id.in_(list(entries))))
        if present == len(entries):
            return
        for model, rows in _publication_rows(entries):
            table = model.__table__
            size = 950 // len(table.columns)
            for start in range(0, len(rows), size):
                statement = upsert(table).values(rows[start:start + size])
                conn.execute(statement.on_conflict_do_nothing(index_elements=["id"]))
