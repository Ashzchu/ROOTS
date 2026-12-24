"""Worldwide city and district lookup using a bundled, read-only GeoNames index."""
import re
import sqlite3
import unicodedata
from contextlib import closing
from functools import lru_cache
from pathlib import Path

DATABASE = Path(__file__).with_name("world.db")


def key(value):
    text = unicodedata.normalize("NFKD", value.casefold())
    return " ".join("".join(c if c.isalnum() else " " for c in text
                            if not unicodedata.combining(c)).split())


def district_key(name):
    return re.sub(r"^(district of |distrito de |county of )| (district|county|distrito)$", "", key(name))


def connect():
    conn = sqlite3.connect(DATABASE.as_uri() + "?mode=ro&immutable=1", uri=True)
    conn.row_factory = sqlite3.Row
    return conn


@lru_cache(maxsize=1)
def countries():
    with closing(connect()) as db:
        return {r["code"]: (r["name"], r["iso"]) for r in db.execute(
            "SELECT * FROM countries WHERE code IN (SELECT DISTINCT country FROM points)")}


@lru_cache(maxsize=1)
def country_keys():
    names = {key(label): cc for cc, labels in countries().items() for label in (cc, *labels)}
    names.update({"uk": "GB", "united states of america": "US", "u s a": "US",
                  "u s": "US", "bharat": "IN", "turkiye": "TR", "uae": "AE",
                  "czechia": "CZ", "south korea": "KR", "viet nam": "VN",
                  "russia": "RU", "taiwan": "TW", "ivory coast": "CI"})
    return names


def point(row, precision=None):
    return dict(id=row["id"], name=row["name"], state=row["state"], district=row["district"],
                country=countries()[row["country"]][0], latitude=row["lat"], longitude=row["lng"],
                precision=precision or ("city" if row["id"] > 0 else "district"))


def search(country, query):
    cc, term = country_keys().get(key(country)), key(query)
    if not cc or not term:
        return []
    with closing(connect()) as db:
        rows = db.execute("""
            SELECT p.* FROM names n JOIN points p ON n.id=p.id
            WHERE n.country=? AND n.term>=? AND n.term<? AND p.id>0
            GROUP BY p.id ORDER BY max(n.term=?) DESC, p.population DESC, p.id LIMIT 12
        """, (cc, term, term + chr(0x10ffff), term))
        return [point(r) for r in rows]


def region(value):
    return re.sub(r" (province|state|prefecture|county|region)$", "", key(value))


@lru_cache(maxsize=2048)
def lookup(country, state, district, name):
    cc = country_keys().get(key(country))
    if not cc:
        return {"status": "country", "choices": []}
    place, _, extra = name.partition(",")
    district, _, province = district.partition(",")
    area = region(state or province or extra)
    with closing(connect()) as db:
        def exact(term, city):
            rows = db.execute("""
                SELECT p.* FROM names n JOIN points p ON n.id=p.id
                WHERE n.country=? AND n.term=? AND (p.id>0)=? ORDER BY p.population DESC
            """, (cc, term, city))
            options = [point(r) for r in rows if not area or region(r["state"]) == area]
            primary = [p for p in options if key(p["name"]) == term]
            return primary or options

        matches = exact(key(place), True) if place else []
        if district:
            matches = [m for m in matches if district_key(m["district"]) == district_key(district)]
        if not matches:
            matches = exact(district_key(district or place), False)
        if not matches and district:
            matches = exact(key(district), True)
        if len(matches) == 1:
            return {"status": "matched", "match": matches[0], "choices": []}
        return {"status": "ambiguous" if matches else "missing", "choices": matches[:30]}


@lru_cache(maxsize=2048)
def by_id(pid):
    with closing(connect()) as db:
        row = db.execute("SELECT * FROM points WHERE id=?", (pid,)).fetchone()
        return point(row) if row else None


def coordinates(place):
    """Older entries can use the index without changing any archived records."""
    if not place:
        return {"latitude": None, "longitude": None}
    if place.latitude is not None and place.longitude is not None:
        result = dict(latitude=place.latitude, longitude=place.longitude)
        if place.id.startswith("atlas:"):
            _, precision, pid, _ = place.id.split(":")
            match = by_id(int(pid))
            result.update(locationPrecision=precision, mapLabel=match["name"] if match else place.name)
        return result
    match = lookup(place.country, place.state, place.district, place.name).get("match")
    if not match:
        return {"latitude": None, "longitude": None}
    return dict(latitude=match["latitude"], longitude=match["longitude"],
                locationPrecision=match["precision"], mapLabel=match["name"])
