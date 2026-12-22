"""Demo seeding for the reconstructed ROOTS backend.

The uploaded bundle contained no database and no fixture files, so the
original demo dataset (57 stories / 199 accounts per the bundle README)
could not be restored verbatim. Instead, the demo database is seeded —
only when the items table is empty — from ``backend/seed_atlas.json``,
which was generated from the sibling React frontend's bundled dataset
(``src/mock/atlas.ts``: 41 records, 48 contributors, 37 places) so the
running applications stay consistent with each other. This is demo seed
data for the reconstructed backend, clearly labelled as such; it is not
presented as the original archive contents.

Mapping notes (frontend record -> backend rows):
* One Place per distinct (village, district, state, country); coordinates
  taken from the first record at that place.
* One Item per story, keeping the frontend record id (so editorial
  collections that reference story ids keep resolving), with the stored
  category translated to the backend taxonomy and marked ``manual``
  (the seed classification is editorial, not automatic).
* Accounts: the main telling (entry paragraphs joined) plus one account
  per version. Language names are converted to codes. Attribution is the
  joined names of contributors whose recorded permission is 'permitted';
  withheld contributors' names are NOT copied into the database at all.
* Story links from the records' symmetric ``related`` lists.

CLI: ``python -m backend.seed make-user --name ... --email ... --password ... --role steward``
creates an operator/steward account (the only way to create privileged
roles, matching the original design where public sign-up is contributor-only).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
import zlib
from pathlib import Path

from . import categorise, db
from .security import hash_password

SEED_PATH = Path(__file__).resolve().parent / "seed_atlas.json"

LANGUAGE_CODES = {
    "english": "en", "hindi": "hi", "bengali": "bn", "punjabi": "pa", "tamil": "ta",
    "telugu": "te", "marathi": "mr", "gujarati": "gu", "kannada": "kn", "malayalam": "ml",
    "odia": "or", "oriya": "or", "assamese": "as", "urdu": "ur", "sanskrit": "sa",
    "nepali": "ne", "sinhala": "si", "arabic": "ar", "persian": "fa", "farsi": "fa",
    "french": "fr", "german": "de", "spanish": "es", "italian": "it",
    "portuguese": "pt", "russian": "ru", "japanese": "ja", "mandarin": "zh",
    "chinese": "zh", "cantonese": "yue", "korean": "ko", "thai": "th",
    "indonesian": "id", "malay": "ms", "vietnamese": "vi", "burmese": "my",
    "khmer": "km", "lao": "lo", "filipino": "fil", "tagalog": "tl", "tibetan": "bo",
    "pashto": "ps", "kurdish": "ku", "turkish": "tr", "greek": "el", "hebrew": "he",
    "latin": "la", "swahili": "sw", "yoruba": "yo", "igbo": "ig", "hausa": "ha",
    "zulu": "zu", "xhosa": "xh", "amharic": "am", "somali": "so", "maori": "mi",
    "welsh": "cy", "irish": "ga", "basque": "eu", "catalan": "ca", "dutch": "nl",
    "swedish": "sv", "norwegian": "nb", "danish": "da", "finnish": "fi",
    "polish": "pl", "ukrainian": "uk", "czech": "cs", "hungarian": "hu",
    "romanian": "ro", "bulgarian": "bg", "serbian": "sr", "croatian": "hr",
    "georgian": "ka", "armenian": "hy", "azerbaijani": "az", "kazakh": "kk",
    "mongolian": "mn", "quechua": "qu", "aymara": "ay", "guarani": "gn",
    "nahuatl": "nah", "maya": "yua", "zapotec": "zap", "mixtec": "mix",
    "ainu": "ain", "nuosu": "ii", "icelandic": "is", "inuktitut": "iu",
    "javanese": "jv", "balinese": "ban", "darija": "ary", "andalusian spanish": "es",
    "salentine italian": "it", "khortha": "kht", "kurukh": "kru", "maithili": "mai",
    "mewari": "mup", "naxi": "nxa", "northern s\u00e1mi": "se", "pur\u00e9pecha": "pua",
    "svan": "sva",
}


def language_code(name: str) -> str:
    """Name (possibly compound, e.g. 'Georgian / Svan') -> primary ISO code."""
    value = (name or "").strip()
    if re.fullmatch(r"[a-z]{2,3}(-[a-zA-Z0-9]{2,8}){0,3}", value):
        return value
    lowered = value.lower()
    if lowered in LANGUAGE_CODES:
        return LANGUAGE_CODES[lowered]
    primary = lowered.split("/")[0].strip().split("(")[0].strip()
    if primary in LANGUAGE_CODES:
        return LANGUAGE_CODES[primary]
    return primary.split()[0][:8] if primary else "en"


def _slug(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text or "")
    ascii_text = "".join(ch for ch in folded if not unicodedata.combining(ch)).lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug or "place"


def seed_if_empty(session) -> dict:
    count = session.query(db.Item).count()
    if count:
        return {"seeded": False, "items": count}
    if not SEED_PATH.exists():
        return {"seeded": False, "items": 0, "reason": "seed_atlas.json missing"}
    data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    stories = data.get("stories", [])
    people = {p["id"]: p for p in data.get("contributors", [])}

    places: dict[tuple, db.Place] = {}
    used_ids: set[str] = set()

    def place_for(story: dict) -> db.Place:
        key = (story["village"], story["district"], story["state"], story["country"])
        if key in places:
            return places[key]
        base = _slug(f'{story["village"]}-{story["district"]}')
        pid, n = base, 2
        while pid in used_ids:
            pid = f"{base}-{n}"
            n += 1
        used_ids.add(pid)
        if story["village"] != story["district"]:
            kind = "Village"
        elif story["district"] != story["state"]:
            kind = "Town"
        else:
            kind = "City"
        place = db.Place(
            id=pid,
            name=story["village"],
            kind=kind,
            fictional=False,
            district=story["district"],
            state=story["state"],
            country=story["country"],
            summary=f"Cultural records held for {story['village']}, {story['district']} district.",
            latitude=story.get("lat"),
            longitude=story.get("lng"),
        )
        session.add(place)
        places[key] = place
        return place

    for idx, story in enumerate(stories, start=1):
        place = place_for(story)
        permitted_people = [
            people[cid] for cid in story.get("contributors", [])
            if cid in people and people[cid].get("attribution") == "permitted"
        ]
        item = db.Item(
            id=story["id"],
            folio=f"F-{idx:03d}",
            title=story["title"],
            excerpt=story.get("summary", ""),
            category=categorise.FRONTEND_TO_BACKEND_CATEGORY.get(story.get("category", ""), categorise.UNCATEGORISED),
            category_source="manual",
            category_confidence=None,
            place_id=place.id,
            year=2026,
            view_count=(zlib.crc32(story["id"].encode()) % 90) + 3,
            corroborated=False,
            contributors_json=json.dumps(permitted_people),
        )
        session.add(item)
        attribution = ", ".join(p["name"] for p in permitted_people) or None
        primary = db.Account(
            item_id=item.id,
            title=story["title"],
            text="\n\n".join(story.get("entry", [])),
            language=language_code(story.get("language", "")),
            source_type="oral",
            source_label=None,
            relation="supports",
            attribution=attribution,
            evidence_url=None,
            place=story["village"],
            published=True,
        )
        session.add(primary)
        session.flush()
        for version in story.get("versions", []):
            session.add(db.Account(
                item_id=item.id,
                title=version.get("label", ""),
                text=version.get("note", ""),
                language=language_code(version.get("language", "")),
                source_type="oral",
                source_label=None,
                relation="supports",
                attribution=None,
                evidence_url=None,
                place=version.get("place"),
                published=True,
            ))
        session.add(db.ItemVersion(
            item_id=item.id, version=1, account_ids=json.dumps([primary.id]), corroborated=False,
        ))

    seen_links = set()
    for story in stories:
        for rel in story.get("related", []):
            pair = tuple(sorted([story["id"], rel]))
            if pair in seen_links or rel == story["id"]:
                continue
            seen_links.add(pair)
            session.add(db.StoryLink(a_id=pair[0], b_id=pair[1], type="related"))

    session.commit()
    return {"seeded": True, "items": len(stories), "places": len(places)}


def make_user(name: str, email: str, password: str, role: str) -> db.User:
    if role not in ("contributor", "steward", "programmer"):
        raise SystemExit("role must be contributor, steward or programmer")
    if not (10 <= len(password) <= 128):
        raise SystemExit("password must be 10-128 characters")
    db.init_db()
    session = db.session_factory()()
    try:
        existing = session.query(db.User).filter_by(email=email.lower()).one_or_none()
        if existing:
            raise SystemExit(f"a user with email {email} already exists")
        user = db.User(name=name, email=email.lower(), password_hash=hash_password(password), role=role)
        session.add(user)
        session.commit()
        return user
    finally:
        session.close()


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="backend.seed")
    sub = parser.add_subparsers(dest="cmd", required=True)
    mk = sub.add_parser("make-user")
    mk.add_argument("--name", required=True)
    mk.add_argument("--email", required=True)
    mk.add_argument("--password", required=True)
    mk.add_argument("--role", default="steward", choices=["contributor", "steward", "programmer"])
    args = parser.parse_args(argv)
    if args.cmd == "make-user":
        user = make_user(args.name, args.email, args.password, args.role)
        print(f"created user {user.email} ({user.role}) id={user.id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
