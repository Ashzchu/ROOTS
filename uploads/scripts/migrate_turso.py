"""Convert a legacy ROOTS Turso snapshot into a new application database.

Run from uploads/ with python -m scripts.migrate_turso OUTPUT.sqlite3.
Set ROOTS_SOURCE_URL and ROOTS_SOURCE_TOKEN in the process environment.
Upload the output to a new Turso database. It contains private account data.
"""

import argparse
from collections import defaultdict
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from sqlalchemy import create_engine
from sqlalchemy.engine import URL

from backend import db


SOURCE_TABLES = (
    "locations", "stories", "contributions", "publication_versions",
    "source_groups", "users", "reviews", "requests",
)
CATEGORIES = {
    "Architecture": "folk-art",
    "Manuscripts": "historical-narratives",
    "Craft": "folk-art",
    "Folklore": "folktales",
    "Festivals": "festivals",
    "Oral Histories": "oral-histories",
    "Rituals": "rituals",
    "Music": "music-and-dance",
    "Dance": "music-and-dance",
    "Cuisine": "cultural-practices",
    "Dialects": "oral-histories",
    "Local Traditions": "traditions",
}


class RejectRedirects(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def read_snapshot():
    endpoint = urlsplit(os.environ["ROOTS_SOURCE_URL"])
    if (
        endpoint.scheme not in ("libsql", "https")
        or not endpoint.hostname
        or not endpoint.hostname.endswith(".turso.io")
        or endpoint.netloc != endpoint.hostname
        or endpoint.path not in ("", "/")
        or endpoint.query
        or endpoint.fragment
    ):
        raise ValueError("ROOTS_SOURCE_URL must be the bare Turso database endpoint.")
    statements = ["BEGIN", *(f"SELECT * FROM {table}" for table in SOURCE_TABLES), "ROLLBACK"]
    body = {
        "requests": [
            *({"type": "execute", "stmt": {"sql": sql}} for sql in statements),
            {"type": "close"},
        ]
    }
    request = Request(
        f"https://{endpoint.hostname}/v2/pipeline",
        data=json.dumps(body).encode(),
        headers={
            "Authorization": f"Bearer {os.environ['ROOTS_SOURCE_TOKEN']}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with closing(build_opener(RejectRedirects()).open(request, timeout=60)) as response:
        results = json.load(response)["results"]
    if len(results) != len(statements) + 1 or any(r["type"] != "ok" for r in results):
        raise RuntimeError("The read-only source snapshot could not be completed.")
    snapshot = {}
    for table, result in zip(SOURCE_TABLES, results[1:-2], strict=True):
        result = result["response"]["result"]
        columns = [column["name"] for column in result["cols"]]
        snapshot[table] = [
            dict(zip(columns, (cell.get("value") for cell in row), strict=True))
            for row in result["rows"]
        ]
    return snapshot


def timestamp(value):
    return datetime.fromtimestamp(float(value), tz=timezone.utc).isoformat()


def select_publication(story, versions, contributions):
    current = versions[story["id"]].get(int(story["version"]))
    if current is None:
        raise ValueError("A story lacks its current publication version.")
    return [contributions[account_id] for account_id in json.loads(current["refs"])]


def migrate(snapshot, output):
    if snapshot["reviews"] or snapshot["requests"]:
        raise ValueError("This pilot importer requires separate mappings for reviews or requests.")

    places = {row["id"]: row for row in snapshot["locations"]}
    users = {row["id"]: row for row in snapshot["users"]}
    contributions = {row["id"]: row for row in snapshot["contributions"]}
    versions = defaultdict(dict)
    for version in snapshot["publication_versions"]:
        versions[version["story_id"]][int(version["number"])] = version
    source_aliases = {
        source_id: f"Source group {index}"
        for index, source_id in enumerate(
            sorted(row["id"] for row in snapshot["source_groups"]), start=1
        )
    }
    published = {}
    stories = []
    for story in snapshot["stories"]:
        accounts = select_publication(story, versions, contributions)
        if not accounts or any(
            account["story_id"] != story["id"]
            or account["status"] != "approved"
            or account["visibility"] != "public"
            or int(account["sensitive"])
            or not int(account["consent"])
            for account in accounts
        ):
            raise ValueError("The current publication contains a nonpublic or missing account.")
        display = json.loads(story["display"])
        lead = accounts[0]
        stories.append(dict(
            id=story["id"], title=lead["title"], excerpt=lead["text"][:240],
            category=CATEGORIES[lead["category"]], category_source="manual",
            folio=display.get("folio") or "",
            year=int(display.get("year") or timestamp(lead["created"])[:4]),
            place_id=story["place_id"],
            view_count=int(story["views"]), corroborated=bool(int(story["corroborated"])),
            created_at=timestamp(lead["created"]), updated_at=timestamp(lead["updated"]),
        ))
        for account in accounts:
            published[account["id"]] = account

    records = []
    for row in contributions.values():
        if row["user_id"] is not None and row["user_id"] not in users:
            raise ValueError("A contribution refers to a missing user.")
        records.append(dict(
            id=row["id"], story_id=row["story_id"], author_id=row["user_id"],
            place_id=row["place_id"], title=row["title"], text=row["text"],
            language=row["language"], category=CATEGORIES[row["category"]],
            category_source="manual", source_type=row["source_type"],
            source_label=source_aliases.get(row["source_id"]),
            attribution=row["attribution"], status=row["status"], visibility=row["visibility"],
            sensitive=bool(int(row["sensitive"])), consent=bool(int(row["consent"])),
            attribution_consent=False, created_at=timestamp(row["created"]),
            updated_at=timestamp(row["updated"]),
        ))

    accounts = [
        dict(
            id=row["id"], item_id=row["story_id"], title=row["title"], text=row["text"],
            language=row["language"], source_type=row["source_type"],
            source_label=source_aliases.get(row["source_id"]), relation=row["relation"],
            attribution=row["attribution"], place=places[row["place_id"]]["name"],
            published=True, created_at=timestamp(row["created"]),
        )
        for row in published.values()
    ]
    history = []
    for row in snapshot["publication_versions"]:
        refs = json.loads(row["refs"])
        if any(contributions[ref]["story_id"] != row["story_id"] for ref in refs):
            raise ValueError("A historical version references a contribution from another story.")
        history.append(dict(
            id=f'{row["story_id"]}:{row["number"]}', item_id=row["story_id"],
            version=int(row["number"]), at=timestamp(row["created"]),
            account_ids=json.dumps([ref for ref in refs if ref in published]),
            corroborated=bool(int(row["corroborated"])),
        ))

    place_rows = []
    for row in places.values():
        detail = json.loads(row["data"])
        place_rows.append(dict(
            id=row["id"], name=row["name"], kind=row["kind"],
            fictional=bool(detail.get("fictional")), country=detail.get("country") or "",
            state=detail.get("state") or "", district=detail.get("district") or "",
            summary=detail.get("summary") or "", latitude=detail.get("lat"),
            longitude=detail.get("lon"),
        ))
    user_rows = []
    for row in users.values():
        if row["role"] not in {"contributor", "steward", "programmer"}:
            raise ValueError("A user has an unknown role.")
        if not row["password_hash"].startswith("$argon2id$"):
            raise ValueError("A user has an unsupported password hash.")
        user_rows.append(dict(row, created_at="1970-01-01T00:00:00+00:00"))

    with output.open("xb"):
        pass
    engine = create_engine(URL.create("sqlite", database=str(output.resolve())))
    try:
        with engine.connect() as connection:
            if connection.exec_driver_sql("PRAGMA journal_mode=WAL").scalar_one() != "wal":
                raise ValueError("The output could not enable WAL mode for Turso upload.")
        with engine.begin() as connection:
            connection.exec_driver_sql("PRAGMA foreign_keys=ON")
            db.Base.metadata.create_all(connection)
            collections = (
                (db.Place, place_rows), (db.User, user_rows), (db.Item, stories),
                (db.Contribution, records), (db.Account, accounts), (db.ItemVersion, history),
            )
            for model, rows in collections:
                if rows:
                    connection.execute(model.__table__.insert(), rows)
            if connection.exec_driver_sql("PRAGMA foreign_key_check").first():
                raise ValueError("The output contains a broken foreign key.")
            if connection.exec_driver_sql("PRAGMA integrity_check").scalar_one() != "ok":
                raise ValueError("The output failed SQLite integrity checks.")
    finally:
        engine.dispose()

    for model, rows in collections:
        print(f"{model.__tablename__} {len(rows)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    migrate(read_snapshot(), args.output)
