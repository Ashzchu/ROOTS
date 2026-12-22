"""Run from uploads with python -m pytest tests/test_library.py."""
import json
from collections import Counter
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from backend import library


def test_library(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'library.db'}")
    monkeypatch.setattr(library.db, "engine", lambda: engine)
    app = FastAPI()
    app.include_router(library.router)
    client = TestClient(app)
    records = json.loads(Path(library.__file__).with_name("library.json").read_text(encoding="utf8"))
    expected = {r["id"]: {k: r[k] for k in r if k not in ("source", "original_id")} for r in records}
    assert Counter(r["source"] for r in records) == {"combined_folklore_150": 150, "folk_stories_real_links": 100}
    assert len(expected) == 250
    zones = Counter(r["zone"] for r in records)
    assert len(zones) == 12

    first = client.get("/api/library/shelves").json()
    library.prepare.cache_clear()
    second = client.get("/api/library/shelves").json()
    assert first != second
    assert first["types"] == sorted({r["type"] for r in records})
    assert [s["zone"] for s in first["shelves"]] == [s["zone"] for s in second["shelves"]] == list(zones)
    visible = set()
    for shelf in first["shelves"]:
        assert shelf["total"] == zones[shelf["zone"]]
        assert len(shelf["items"]) == min(6, shelf["total"])
        for item in shelf["items"]:
            assert item["zone"] == shelf["zone"] and item["id"] not in visible
            visible.add(item["id"])
    assert len(visible) == 65

    def search(**params):
        return client.get("/api/library/search", params=params).json()

    assert search()["total"] == 250
    pages = [search(offset=i)["items"] for i in range(0, 250, 24)]
    assert {r["id"]: r for page in pages for r in page} == expected
    hidden = next(r for k, r in expected.items() if k not in visible)
    assert hidden in search(q=hidden["title"])["items"]
    for field in ("city", "country", "region", "zone", "type"):
        assert search(q=hidden[field])["total"] >= 1
    for kind in first["types"]:
        assert search(type=kind)["total"] == sum(r["type"] == kind for r in records)
    assert search(q="no-such-resource-87342")["total"] == 0
    with engine.begin() as conn:
        conn.execute(library.resources.update().where(library.c.id == hidden["id"])
                     .values(title="old", revision="old"))
    library.prepare.cache_clear()
    assert hidden in search(q=hidden["title"])["items"]
    assert search()["total"] == 250
