"""ROOTS backend — FastAPI application (reconstructed).

The uploaded bundle contained no Python code, only the backend project's
own web frontend (``app.js`` etc.), configs and README. This module rebuilds
the API those files describe:

* Cookie-session auth with roles contributor / steward / programmer.
  Public sign-up creates contributors only; privileged accounts are made
  by an operator CLI (``python -m backend.seed make-user ...``), matching
  the original design where "only the operator CLI creates programmers".
* Places -> items (stories) -> accounts (tellings) public catalogue with
  search/filter/pagination.
* Contribution review workflow (submit -> steward decision -> publish),
  correction/removal request tickets, Witness Lens source-group simulation.
* Automatic library categorisation (see categorise.py) applied on submit,
  on publish, and via a safe backfill for existing uncategorised records.
* Programmer console: database status, user management, SQL backup.
* Serves the project's own static frontend shell at the site root.

Database: SQLAlchemy over SQLite (demo, ``.runtime/demo.sqlite3``) by
default, or whatever ``DATABASE_URL`` points at. Seeding happens only into
an empty database (see seed.py). ``ROOTS_ORIGINS`` whitelists CORS origins
(the sibling React frontend on :5173 is allowed by default, as in
compose.yaml). ``ROOTS_SECURE_COOKIE=1`` marks the session cookie Secure
for https deployments.
"""

from __future__ import annotations

import json
import os
import re
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Lock
import time
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import categorise, db, library, library_entries
from .automatic_review import review_reason
from . import gazetteer
from .categorise import UNCATEGORISED
from .contribution_places import Location, PROPOSED
from .security import hash_password, hash_token, new_session_token, verify_password

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEMO = os.environ.get("ROOTS_DEMO", "0" if os.environ.get("VERCEL") else "1") not in (
    "0", "false", "no"
)
SESSION_COOKIE = "roots_session"
SESSION_DAYS = 30
LANGUAGE_RE = re.compile(r"^[a-z]{2,3}(-[a-zA-Z0-9]{2,8}){0,3}$")
SOURCE_TYPES = ("oral", "observation", "document", "web", "unknown")

@asynccontextmanager
async def _lifespan(_app: FastAPI):
    db.init_db()
    if not (os.environ.get("VERCEL") or db.provider_name() == "turso"):
        session = db.session_factory()()
        try:
            from . import seed as _seed
            _seed.seed_if_empty(session)
            items = session.query(db.Item).all()
            for item in items:
                item.text = "\n\n".join(a.text for a in published_accounts(session, item.id))
            contributions = session.query(db.Contribution).all()
            categorise.backfill(items, contributions)
            session.commit()
        finally:
            session.close()
    yield


app = FastAPI(title="ROOTS API", version="1.0.0", lifespan=_lifespan)
app.include_router(library.router)

# ponytail: process-local sliding-window rate limiter; swap for Redis/edge limits if multi-instance scaling needs global quotas.
_RATE_BUCKETS: dict[str, deque[float]] = {}
_RATE_LOCK = Lock()


def _rate_limit(request: Request, bucket: str, max_calls: int, window_seconds: int = 60) -> None:
    host = request.client.host if request.client else "unknown"
    key = f"{bucket}:{host}"
    now = time.monotonic()
    cutoff = now - window_seconds
    with _RATE_LOCK:
        dq = _RATE_BUCKETS.get(key)
        if dq is None:
            if len(_RATE_BUCKETS) > 4096:
                stale = [k for k, v in _RATE_BUCKETS.items() if not v or v[-1] < cutoff]
                for k in stale:
                    _RATE_BUCKETS.pop(k, None)
            dq = deque()
            _RATE_BUCKETS[key] = dq
        while dq and dq[0] < cutoff:
            dq.popleft()
        if len(dq) >= max_calls:
            raise HTTPException(429, "Too many requests. Please wait a moment and try again.")
        dq.append(now)

_origins = [o.strip() for o in os.environ.get(
    "ROOTS_ORIGINS",
    "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000,http://localhost:8000",
).split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_session():
    session = db.session_factory()()
    try:
        yield session
    finally:
        session.close()


# --------------------------------------------------------------------------
# Serializers
# --------------------------------------------------------------------------

def user_out(u: db.User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role}


def _account_group(a: db.Account) -> tuple[str, str]:
    key = a.source_label or a.attribution or "anonymous"
    label = a.source_label or a.attribution or "Anonymous"
    return key, label


def support_for(accounts: list[db.Account], corroborated: bool = False) -> dict:
    groups: dict[str, list[db.Account]] = {}
    for a in accounts:
        groups.setdefault(_account_group(a)[0], []).append(a)
    declared = [g for g in groups if g != "anonymous"]
    near_dup = 0
    for i in range(len(accounts)):
        for j in range(i + 1, len(accounts)):
            if categorise.similarity(accounts[i].text, accounts[j].text) >= 0.8:
                near_dup += 1
    if corroborated:
        status = "corroborated"
    elif len(declared) >= 2:
        status = "eligible_for_review"
    elif accounts:
        status = "single_source"
    else:
        status = "no_accounts"
    return {
        "status": status,
        "accounts": len(accounts),
        "supportingGroups": len(declared),
        "declaredGroups": len(declared),
        "unknownProvenance": sum(1 for a in accounts if a.source_type == "unknown"),
        "nearDuplicates": near_dup,
        "disagreements": sum(1 for a in accounts if a.relation == "disagrees"),
        "references": sum(1 for a in accounts if a.evidence_url),
    }


def published_accounts(session: Session, item_id: str) -> list[db.Account]:
    return (session.query(db.Account)
            .filter_by(item_id=item_id, published=True)
            .order_by(db.Account.created_at, db.Account.id).all())


def account_out(a: db.Account) -> dict:
    return {
        "id": a.id, "language": a.language, "sourceType": a.source_type,
        "relation": a.relation, "title": a.title, "text": a.text,
        "attribution": a.attribution, "evidenceUrl": a.evidence_url,
        "place": a.place,
    }


def place_out(p: db.Place, items: int, accounts: int, categories: int) -> dict:
    return {
        "id": p.id, "name": p.name, "kind": p.kind, "fictional": bool(p.fictional),
        "district": p.district, "state": p.state, "country": p.country,
        "summary": p.summary, "count": items, "accounts": accounts,
        "categoryCount": categories, "gap": items == 0,
        **gazetteer.coordinates(p),
    }


def item_card(item: db.Item, place: db.Place | None, accounts: list[db.Account]) -> dict:
    return {
        "id": item.id, "folio": item.folio, "category": item.category,
        "title": item.title, "excerpt": item.excerpt,
        "place": place.name if place else "", "country": place.country if place else "",
        "support": support_for(accounts, item.corroborated),
    }


def item_detail(session: Session, item: db.Item) -> dict:
    return item_detail_out(item, session.get(db.Place, item.place_id), published_accounts(session, item.id))


def item_detail_out(item: db.Item, place: db.Place | None, accounts: list[db.Account]) -> dict:
    contributors = []
    if item.contributors_json:
        try:
            contributors = json.loads(item.contributors_json)
        except Exception:
            contributors = []
    return {
        "id": item.id, "folio": item.folio, "category": item.category,
        "title": item.title, "excerpt": item.excerpt,
        "place": place.name if place else "", "district": place.district if place else "",
        "state": place.state if place else "",
        "country": place.country if place else "", "placeId": item.place_id,
        **gazetteer.coordinates(place),
        "year": item.year, "support": support_for(accounts, item.corroborated),
        "accounts": [account_out(a) for a in accounts],
        "contributors": contributors,
        "library": library_entries.metadata(item.id),
    }


def _normalized_text(value: str | None) -> str:
    return " ".join((value or "").split()).casefold()


def _submission_key_id(user_id: str, client_request_id: str | None) -> str | None:
    cleaned = (client_request_id or "").strip()
    return f"{user_id}:{cleaned}" if cleaned else None


def _existing_contribution(
    session: Session,
    user_id: str,
    place_id: str,
    title: str,
    text: str,
    client_request_id: str | None,
) -> db.Contribution | None:
    key_id = _submission_key_id(user_id, client_request_id)
    if key_id:
        key_row = session.get(db.SubmissionKey, key_id)
        if key_row and key_row.user_id == user_id:
            existing = session.get(db.Contribution, key_row.contribution_id)
            if existing and existing.author_id == user_id:
                return existing
    norm_title = _normalized_text(title)
    norm_text = _normalized_text(text)
    candidates = (
        session.query(db.Contribution)
        .filter(
            db.Contribution.author_id == user_id,
            db.Contribution.place_id == place_id,
            db.Contribution.status != "withdrawn",
        )
        .order_by(db.Contribution.created_at.desc())
        .all()
    )
    for row in candidates:
        if _normalized_text(row.title) == norm_title and _normalized_text(row.text) == norm_text:
            return row
    return None


def _record_submission_key(session: Session, user_id: str, contribution_id: str,
                           client_request_id: str | None) -> None:
    key_id = _submission_key_id(user_id, client_request_id)
    if not key_id or session.get(db.SubmissionKey, key_id):
        return
    session.add(db.SubmissionKey(id=key_id, user_id=user_id, contribution_id=contribution_id))


def contribution_list_item(c: db.Contribution, place: db.Place | None = None,
                           last_review: db.Review | None = None) -> dict:
    out = {
        "id": c.id,
        "status": c.status,
        "title": c.title,
        "placeId": c.place_id,
        "language": c.language,
        "updatedAt": c.updated_at,
        "createdAt": c.created_at,
        "category": c.category,
        "storyId": c.story_id,
        "sourceLabel": c.source_label,
        "attribution": c.attribution,
        "reason": last_review.reason if last_review else None,
    }
    if place:
        out["location"] = {
            "id": place.id, "name": place.name, "district": place.district,
            "state": place.state, "country": place.country,
            **gazetteer.coordinates(place),
        }
    return out


def _serialize_contribution_rows(session: Session, rows: list[db.Contribution]) -> list[dict]:
    if not rows:
        return []
    places_by_id = {
        place.id: place for place in session.query(db.Place).filter(
            db.Place.id.in_({c.place_id for c in rows})
        )
    }
    last_reviews: dict[str, db.Review] = {}
    for review in (
        session.query(db.Review)
        .filter(db.Review.contribution_id.in_([c.id for c in rows]))
        .order_by(db.Review.at.asc())
        .all()
    ):
        last_reviews[review.contribution_id] = review
    return [
        contribution_list_item(c, places_by_id.get(c.place_id), last_reviews.get(c.id))
        for c in rows
    ]


def paged(items: list, total: int, limit: int, offset: int) -> dict:
    return {"items": items, "total": total, "limit": limit, "offset": offset}


def ticket_out(t: db.Request) -> dict:
    return {"id": t.id, "kind": t.kind, "status": t.status, "message": t.message,
            "response": t.response, "createdAt": t.created_at, "accountId": t.account_id}


def published_corpus(session: Session) -> list[dict]:
    texts = defaultdict(list)
    for account in session.query(db.Account).filter_by(published=True).order_by(
            db.Account.created_at, db.Account.id):
        texts[account.item_id].append(account.text)
    return [{"id": item.id, "title": item.title, "text": "\n\n".join(texts[item.id]),
             "category": item.category} for item in session.query(db.Item)]


def contribution_analysis(session: Session, c: db.Contribution) -> dict:
    return categorise.analyze(c.title, c.text, c.source_type, c.evidence_url, published_corpus(session))


def contribution_detail(session: Session, c: db.Contribution, *, include_analysis: bool = True) -> dict:
    place = session.get(db.Place, c.place_id)
    reviews = (session.query(db.Review).filter_by(contribution_id=c.id)
               .order_by(db.Review.at).all())
    out = {
        "id": c.id, "status": c.status, "visibility": c.visibility,
        "language": c.language, "title": c.title, "text": c.text,
        "category": c.category, "categorySource": c.category_source,
        "categoryConfidence": c.category_confidence,
        "sourceType": c.source_type, "sourceLabel": c.source_label,
        "attribution": c.attribution, "evidenceUrl": c.evidence_url,
        "sensitive": bool(c.sensitive), "consent": bool(c.consent),
        "placeId": c.place_id, "storyId": c.story_id,
        "location": {"id": place.id, "name": place.name, "district": place.district,
                     "state": place.state, "country": place.country, **gazetteer.coordinates(place)} if place else None,
        "createdAt": c.created_at, "updatedAt": c.updated_at,
        "reviews": [{"decision": r.decision, "at": r.at, "reason": r.reason, "automatic": r.steward_id is None} for r in reviews],
    }
    if include_analysis:
        out.update(contribution_analysis(session, c))
    return out


# --------------------------------------------------------------------------
# Auth
# --------------------------------------------------------------------------

def current_user(request: Request, session: Session) -> db.User | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    row = session.get(db.Session, hash_token(token))
    if not row or row.expires_at < _now():
        return None
    return session.get(db.User, row.user_id)


def require_user(request: Request, session: Session) -> db.User:
    user = current_user(request, session)
    if not user:
        raise HTTPException(401, "Sign-in required.")
    return user


def require_role(request: Request, session: Session, roles: tuple[str, ...]) -> db.User:
    user = require_user(request, session)
    if user.role not in roles:
        raise HTTPException(403, "This action needs a different account role.")
    return user


def start_session(session: Session, user: db.User, response) -> None:
    token = new_session_token()
    session.add(db.Session(
        id=hash_token(token), user_id=user.id,
        expires_at=(datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)).isoformat(),
    ))
    session.commit()
    secure = bool(os.environ.get("VERCEL")) or os.environ.get(
        "ROOTS_SECURE_COOKIE", ""
    ).lower() in ("1", "true", "yes")
    response.set_cookie(SESSION_COOKIE, token, httponly=True, samesite="lax",
                        secure=secure, path="/", max_age=SESSION_DAYS * 24 * 3600)


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


@app.post("/api/auth/signup")
@app.post("/api/signup")
def signup(body: SignupIn, request: Request, response: Response, session: Session = Depends(get_session)):
    _rate_limit(request, "auth", 30, 60)
    email = body.email.lower()
    if session.query(db.User).filter_by(email=email).one_or_none():
        raise HTTPException(409, "An account already exists for that email address.")
    user = db.User(name=body.name.strip(), email=email,
                   password_hash=hash_password(body.password), role="contributor")
    session.add(user)
    session.commit()
    session.refresh(user)
    start_session(session, user, response)
    return user_out(user)


@app.post("/api/auth/login")
@app.post("/api/login")
def login(body: LoginIn, request: Request, response: Response, session: Session = Depends(get_session)):
    _rate_limit(request, "auth", 30, 60)
    user = session.query(db.User).filter_by(email=body.email.lower()).one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "That email and password combination was not recognised.")
    start_session(session, user, response)
    return user_out(user)


@app.post("/api/auth/logout")
@app.post("/api/logout")
def logout(request: Request, response: Response, session: Session = Depends(get_session)):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        row = session.get(db.Session, hash_token(token))
        if row:
            session.delete(row)
            session.commit()
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@app.get("/api/me")
def me(request: Request, session: Session = Depends(get_session)):
    user = current_user(request, session)
    if not user:
        raise HTTPException(401, "Not signed in.")
    return user_out(user)


# --------------------------------------------------------------------------
# Public directory + catalogue
# --------------------------------------------------------------------------

@app.get("/api/health")
def health(session: Session = Depends(get_session)):
    return {"database": db.provider_name(), "demo": DEMO, "encoder": "lexical"}


@app.get("/api/atlas/countries")
def atlas_countries():
    return sorted(name for name, iso in gazetteer.countries().values())


@app.post("/api/atlas/resolve")
def atlas_resolve(body: Location):
    return gazetteer.lookup(body.country, body.state, body.district, body.name)


@app.get("/api/atlas/cities")
def atlas_cities(country: str = Query(max_length=80), q: str = Query(min_length=1, max_length=120)):
    return gazetteer.search(country, q)


@app.get("/api/places")
def places(session: Session = Depends(get_session)):
    rows = session.query(
        db.Place, func.count(db.Item.id.distinct()), func.count(db.Account.id),
        func.count(db.Item.category.distinct()),
    ).outerjoin(db.Item, db.Item.place_id == db.Place.id).outerjoin(
        db.Account, (db.Account.item_id == db.Item.id) & db.Account.published.is_(True)
    ).filter(db.Place.kind != PROPOSED).group_by(db.Place.id).order_by(
        db.Place.country, db.Place.state, db.Place.name).all()
    return [place_out(place, items, accounts, categories) for place, items, accounts, categories in rows]


@app.get("/api/categories")
def categories(session: Session = Depends(get_session)):
    present = {row[0] for row in session.query(db.Item.category).distinct().all()}
    present |= {row[0] for row in session.query(db.Contribution.category).distinct().all()}
    ordered = [slug for slug in categorise.TAXONOMY if slug in present]
    ordered += sorted(s for s in present if s not in categorise.TAXONOMY and s != UNCATEGORISED)
    if UNCATEGORISED in present:
        ordered.append(UNCATEGORISED)
    return ordered


@app.get("/api/languages")
def languages(session: Session = Depends(get_session)):
    codes = {row[0] for row in session.query(db.Account.language).distinct().all()}
    codes |= {row[0] for row in session.query(db.Contribution.language).distinct().all()}
    return sorted(codes)


@app.get("/api/map.geojson")
def map_geojson(session: Session = Depends(get_session)):
    """Place pins as a GeoJSON FeatureCollection (consumed by
    integration/world-map.mjs; the React atlas draws its own static
    boundaries and does not depend on this shape)."""
    features = []
    for place in places(session):
        if place["latitude"] is None or place["longitude"] is None:
            continue
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [place["longitude"], place["latitude"]]},
            "properties": place,
        })
    return {"type": "FeatureCollection", "features": features}


@app.get("/api/items")
def items(q: str = "", category: str = "", language: str = "", country: str = "",
          libraryOnly: bool | None = None,
          state: str = "", district: str = "", placeId: str = "",
          trending: bool = False, checkout: bool = False, detail: bool = False,
          limit: int = Query(24, ge=1, le=100), offset: int = Query(0, ge=0),
          session: Session = Depends(get_session)):
    if libraryOnly is not False:
        library_entries.publish(db.engine())
    query = session.query(db.Item)
    if libraryOnly is not None:
        imported = db.Item.id.startswith(library_entries.PREFIX)
        query = query.filter(imported if libraryOnly else ~imported)
    if category:
        cat_raw = category.strip().casefold()
        if cat_raw in categorise.FRONTEND_TO_BACKEND_CATEGORY:
            alias_slugs = [
                slug for slug, fe in categorise.BACKEND_TO_FRONTEND_CATEGORY.items()
                if fe == cat_raw and slug != UNCATEGORISED
            ]
            query = query.filter(db.Item.category.in_(alias_slugs))
        elif cat_raw in categorise.TAXONOMY or cat_raw == UNCATEGORISED:
            query = query.filter_by(category=cat_raw)
        else:
            raise HTTPException(422, f"Unknown category '{category.strip()}'.")
    if placeId:
        query = query.filter_by(place_id=placeId)
    if country or state or district:
        locations = select(db.Place.id)
        for column, value in ((db.Place.country, country), (db.Place.state, state),
                              (db.Place.district, district)):
            cleaned = value.strip()
            if cleaned:
                locations = locations.where(func.lower(func.trim(column)) == cleaned.casefold())
        query = query.filter(db.Item.place_id.in_(locations))
    if language:
        query = query.filter(db.Item.id.in_(
            select(db.Account.item_id).where(db.Account.language == language, db.Account.published.is_(True))))
    if q:
        escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        like = f"%{escaped}%"
        matched_accounts = select(db.Account.item_id).where(
            or_(db.Account.title.like(like, escape="\\"), db.Account.text.like(like, escape="\\")))
        query = query.filter(or_(db.Item.title.like(like, escape="\\"), db.Item.excerpt.like(like, escape="\\"),
                                  db.Item.id.in_(matched_accounts)))
    total = query.count()
    if trending:
        query = query.order_by(db.Item.view_count.desc(), db.Item.id)
    elif checkout:
        counts = (session.query(db.Account.item_id, func.count(db.Account.id).label("n"))
                  .filter_by(published=True).group_by(db.Account.item_id).subquery())
        query = query.outerjoin(counts, counts.c.item_id == db.Item.id).order_by(
            func.coalesce(counts.c.n, 0).desc(), db.Item.view_count.desc(), db.Item.id)
    else:
        query = query.order_by(db.Item.created_at.desc(), db.Item.id)
    rows = query.limit(limit).offset(offset).all()
    if not rows:
        return paged([], total, limit, offset)
    places_by_id = {
        place.id: place for place in session.query(db.Place).filter(
            db.Place.id.in_({item.place_id for item in rows})
        )
    }
    accounts_by_item = defaultdict(list)
    for account in session.query(db.Account).filter(
        db.Account.item_id.in_([item.id for item in rows]), db.Account.published.is_(True)
    ).order_by(db.Account.created_at, db.Account.id):
        accounts_by_item[account.item_id].append(account)
    if detail:
        related = defaultdict(list)
        for link in session.query(db.StoryLink).filter(
            db.StoryLink.a_id.in_([item.id for item in rows]), db.StoryLink.type == "related"
        ):
            related[link.a_id].append(link.b_id)
        return paged([
            dict(item_detail_out(item, places_by_id.get(item.place_id), accounts_by_item[item.id]),
                 relatedIds=related[item.id])
            for item in rows
        ], total, limit, offset)
    return paged([
        item_card(item, places_by_id.get(item.place_id), accounts_by_item[item.id])
        for item in rows
    ], total, limit, offset)


def _get_item(session: Session, item_id: str) -> db.Item:
    if item_id.startswith(library_entries.PREFIX):
        library_entries.publish(db.engine())
    item = session.get(db.Item, item_id)
    if not item:
        raise HTTPException(404, "Story not found.")
    return item


@app.get("/api/items/{item_id}")
def item_detail_route(item_id: str, session: Session = Depends(get_session)):
    return item_detail(session, _get_item(session, item_id))


@app.get("/api/items/{item_id}/graph")
def item_graph(item_id: str, session: Session = Depends(get_session)):
    item = _get_item(session, item_id)
    place = session.get(db.Place, item.place_id)
    nodes, edges = [], []
    nodes.append({"id": item.id, "type": "story", "storyId": item.id, "title": item.title})
    if place:
        nodes.append({"id": place.id, "type": "place", "title": place.name})
        edges.append({"source": item.id, "type": "situated_in", "target": place.id})
    for a in published_accounts(session, item.id):
        nodes.append({"id": a.id, "type": "account", "title": a.title or item.title})
        edges.append({"source": a.id, "type": a.relation or "supports", "target": item.id})
    links = (session.query(db.StoryLink)
             .filter(or_(db.StoryLink.a_id == item.id, db.StoryLink.b_id == item.id)).all())
    for link in links:
        other_id = link.b_id if link.a_id == item.id else link.a_id
        other = session.get(db.Item, other_id)
        if not other:
            continue
        if other_id not in {n["id"] for n in nodes}:
            nodes.append({"id": other.id, "type": "story", "storyId": other.id, "title": other.title})
        edges.append({"source": item.id, "type": link.type, "target": other.id})
    return {"nodes": nodes, "edges": edges}


@app.get("/api/items/{item_id}/versions")
def item_versions(item_id: str, session: Session = Depends(get_session)):
    _get_item(session, item_id)
    rows = (session.query(db.ItemVersion).filter_by(item_id=item_id)
            .order_by(db.ItemVersion.version).all())
    return [{"version": r.version, "at": r.at, "accountIds": json.loads(r.account_ids or "[]"),
             "corroborated": bool(r.corroborated)} for r in rows]


@app.post("/api/items/{item_id}/view")
def item_view(item_id: str, request: Request, session: Session = Depends(get_session)):
    _rate_limit(request, "view", 120, 60)
    item = _get_item(session, item_id)
    item.view_count = (item.view_count or 0) + 1
    session.commit()
    return {"ok": True, "views": item.view_count}


class ReportIn(BaseModel):
    kind: str = Field(default="report", max_length=40)
    message: str = Field(min_length=1, max_length=1500)


@app.post("/api/accounts/{account_id}/report")
def report_account(account_id: str, body: ReportIn, request: Request,
                   session: Session = Depends(get_session)):
    _rate_limit(request, "report", 20, 60)
    account = session.get(db.Account, account_id)
    if not account:
        raise HTTPException(404, "Account not found.")
    user = current_user(request, session)
    ticket = db.Request(kind=body.kind or "report", status="open", message=body.message,
                        account_id=account.id, item_id=account.item_id,
                        reported_by=user.id if user else None)
    session.add(ticket)
    session.commit()
    return ticket_out(ticket)


# --------------------------------------------------------------------------
# Contributions + review
# --------------------------------------------------------------------------

class ContributionIn(BaseModel):
    placeId: str | None = None
    location: Location | None = None
    storyId: str | None = None
    title: str = Field(min_length=2, max_length=120)
    text: str = Field(min_length=20, max_length=20030)
    category: str | None = None
    language: str
    sourceType: str = "unknown"
    accountBasis: Literal["witnessed", "generational", "community", "documentation"] | None = None
    sourceLabel: str | None = Field(default=None, max_length=500)
    evidenceUrl: str | None = Field(default=None, max_length=500)
    attribution: str | None = Field(default=None, max_length=120)
    attributionConsent: bool = False
    visibility: str = "public"
    sensitive: bool = False
    consent: bool = False
    clientRequestId: str | None = Field(default=None, min_length=8, max_length=120)

    def validate(self, session: Session, *, save_place: bool = False) -> str:
        if bool(self.placeId) == bool(self.location):
            raise HTTPException(422, "Choose a listed place or enter a location.")
        if self.sourceType not in SOURCE_TYPES:
            raise HTTPException(422, "Unknown source type.")
        if not LANGUAGE_RE.match(self.language or ""):
            raise HTTPException(422, "Language must be a code such as en, hi or bn.")
        if self.category and self.category not in categorise.TAXONOMY:
            raise HTTPException(422, "Unknown category.")
        if self.attribution and not self.attributionConsent:
            raise HTTPException(422, "Public credit needs the permission confirmation.")
        if not self.consent:
            raise HTTPException(422, "Consent to store the account is required.")
        if self.evidenceUrl and not self.evidenceUrl.startswith(("http://", "https://")):
            raise HTTPException(422, "Public reference must be a web address.")
        if self.location:
            place_id = self.location.resolve(session, save=save_place)
        else:
            place = session.get(db.Place, self.placeId)
            if not place or place.kind == PROPOSED:
                raise HTTPException(422, "Choose a listed place or enter its location.")
            place_id = place.id
        if self.storyId:
            target = session.get(db.Item, self.storyId)
            if not target or target.place_id != place_id:
                raise HTTPException(422, "The chosen story is not at this place.")
        return place_id


def _apply_input(c: db.Contribution, body: ContributionIn, place_id: str) -> None:
    c.place_id = place_id
    c.story_id = body.storyId or None
    c.title = body.title
    c.text = body.text
    c.language = body.language
    c.source_type = body.sourceType
    # The source workspace may omit a private label for
    # unknown/observation sources; mirror that here.
    c.source_label = body.sourceLabel or None
    c.evidence_url = body.evidenceUrl or None
    c.attribution = body.attribution or None
    c.attribution_consent = bool(body.attributionConsent)
    c.sensitive = bool(body.sensitive)
    c.visibility = "restricted" if body.sensitive else (body.visibility if body.visibility in ("public", "restricted") else "public")
    c.consent = bool(body.consent)
    if body.category:
        c.category = body.category
        c.category_source = "manual"
        c.category_confidence = None
    else:
        prediction = categorise.predict(body.title, body.text)
        c.category = prediction["category"]
        c.category_source = "auto"
        c.category_confidence = prediction["confidence"]


@app.post("/api/contributions/analyze")
def analyze_contribution(body: ContributionIn, request: Request,
                         session: Session = Depends(get_session)):
    require_user(request, session)
    body.validate(session)
    return categorise.analyze(body.title, body.text, body.sourceType, body.evidenceUrl,
                              published_corpus(session))


@app.post("/api/contributions", status_code=201)
def submit_contribution(body: ContributionIn, request: Request, response: Response,
                        session: Session = Depends(get_session)):
    _rate_limit(request, "contribute", 20, 60)
    user = require_user(request, session)
    place_id = body.validate(session, save_place=True)
    existing = _existing_contribution(
        session, user.id, place_id, body.title, body.text, body.clientRequestId
    )
    if existing is not None:
        _record_submission_key(session, user.id, existing.id, body.clientRequestId)
        try:
            session.commit()
        except IntegrityError:
            session.rollback()
        response.status_code = 200
        detail = contribution_detail(session, existing, include_analysis=False)
        detail["duplicate"] = True
        return detail
    c = db.Contribution(author_id=user.id, status="pending")
    _apply_input(c, body, place_id)
    session.add(c)
    automatic_review(session, c, body.accountBasis)
    _record_submission_key(session, user.id, c.id, body.clientRequestId)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        winner = _existing_contribution(
            session, user.id, place_id, body.title, body.text, body.clientRequestId
        )
        if winner is None:
            raise HTTPException(409, "A matching contribution was just saved. Please refresh.")
        response.status_code = 200
        detail = contribution_detail(session, winner, include_analysis=False)
        detail["duplicate"] = True
        return detail
    return contribution_detail(session, c, include_analysis=False)


@app.get("/api/contributions/mine")
def my_contributions(limit: int = Query(15, ge=1, le=100), offset: int = Query(0, ge=0),
                     request: Request = None, session: Session = Depends(get_session)):
    user = require_user(request, session)
    query = session.query(db.Contribution).filter_by(author_id=user.id)
    rows = query.order_by(db.Contribution.updated_at.desc()).limit(limit).offset(offset).all()
    total = len(rows) if offset == 0 and len(rows) < limit else query.count()
    return paged(_serialize_contribution_rows(session, rows), total, limit, offset)


@app.get("/api/contributions/queue")
def contribution_queue(status: str = "pending", limit: int = Query(15, ge=1, le=100),
                       offset: int = Query(0, ge=0), request: Request = None,
                       session: Session = Depends(get_session)):
    require_role(request, session, ("steward", "programmer"))
    query = session.query(db.Contribution).filter_by(status=status)
    rows = query.order_by(db.Contribution.updated_at.desc()).limit(limit).offset(offset).all()
    total = len(rows) if offset == 0 and len(rows) < limit else query.count()
    return paged(_serialize_contribution_rows(session, rows), total, limit, offset)


def _get_contribution(session: Session, cid: str, user: db.User) -> db.Contribution:
    c = session.get(db.Contribution, cid)
    if not c:
        raise HTTPException(404, "Contribution not found.")
    if user.role not in ("steward", "programmer") and c.author_id != user.id:
        raise HTTPException(404, "Contribution not found.")
    return c


@app.get("/api/contributions/{cid}")
def one_contribution(cid: str, analysis: bool = True, request: Request = None,
                     session: Session = Depends(get_session)):
    user = require_user(request, session)
    return contribution_detail(session, _get_contribution(session, cid, user),
                               include_analysis=analysis)


@app.patch("/api/contributions/{cid}")
def replace_contribution(cid: str, body: ContributionIn, request: Request, response: Response,
                         session: Session = Depends(get_session)):
    user = require_user(request, session)
    key_id = _submission_key_id(user.id, body.clientRequestId)
    if key_id:
        key_row = session.get(db.SubmissionKey, key_id)
        if key_row and key_row.user_id == user.id:
            existing = session.get(db.Contribution, key_row.contribution_id)
            if existing and existing.author_id == user.id:
                response.status_code = 200
                detail = contribution_detail(session, existing, include_analysis=False)
                detail["duplicate"] = True
                return detail
    old = _get_contribution(session, cid, user)
    if old.author_id != user.id:
        raise HTTPException(403, "Only the contributor can revise this account.")
    if old.status == "approved":
        raise HTTPException(422, "An approved account cannot be replaced this way.")
    if old.status == "withdrawn":
        raise HTTPException(409, "A withdrawn account cannot be revised. Submit a new account instead.")
    place_id = body.validate(session, save_place=True)
    new = db.Contribution(author_id=user.id, status="pending", replaces_id=old.id)
    _apply_input(new, body, place_id)
    old.status = "withdrawn"
    old.updated_at = _now()
    session.add(new)
    automatic_review(session, new, body.accountBasis)
    _record_submission_key(session, user.id, new.id, body.clientRequestId)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        if key_id:
            key_row = session.get(db.SubmissionKey, key_id)
            if key_row and key_row.user_id == user.id:
                existing = session.get(db.Contribution, key_row.contribution_id)
                if existing and existing.author_id == user.id:
                    response.status_code = 200
                    detail = contribution_detail(session, existing, include_analysis=False)
                    detail["duplicate"] = True
                    return detail
        raise HTTPException(409, "This revision was already saved. Please refresh.")
    return contribution_detail(session, new)


@app.post("/api/contributions/{cid}/withdraw")
def withdraw_contribution(cid: str, request: Request, session: Session = Depends(get_session)):
    user = require_user(request, session)
    c = _get_contribution(session, cid, user)
    if c.author_id != user.id:
        raise HTTPException(403, "Only the contributor can withdraw this account.")
    if c.status == "withdrawn":
        return {"ok": True}
    was_approved = c.status == "approved"
    original_title, original_text, original_lang = c.title, c.text, c.language
    story_id = c.story_id
    c.status = "withdrawn"
    c.text = ""
    c.attribution = None
    c.updated_at = _now()
    if was_approved and story_id:
        matched = (
            session.query(db.Account)
            .filter_by(item_id=story_id, published=True)
            .all()
        )
        changed_item = False
        for acc in matched:
            if acc.id == c.id or (
                acc.title == original_title
                and acc.language == original_lang
                and acc.text == original_text
            ):
                acc.published = False
                acc.text = ""
                acc.attribution = None
                changed_item = True
        if changed_item:
            session.flush()
            item = session.get(db.Item, story_id)
            if item:
                if item.excerpt == original_text[:240] or item.folio == f"Auto-{c.id}":
                    item.excerpt = ""
                _append_item_version(session, item)
    session.commit()
    return {"ok": True}


class DecideIn(BaseModel):
    decision: str
    reason: str = Field(min_length=5, max_length=1500)
    storyId: str | None = None
    relation: str | None = None
    newStory: bool = False


def _next_folio(session: Session) -> str:
    folios = [f[0] for f in session.query(db.Item.folio).all() if f[0] and not f[0].startswith("Auto-")]
    top = 0
    for folio in folios:
        m = re.search(r"(\d+)$", folio or "")
        if m:
            top = max(top, int(m.group(1)))
    return f"F-{top + 1:03d}"


def _append_item_version(session: Session, item: db.Item) -> None:
    current = session.query(func.max(db.ItemVersion.version)).filter_by(item_id=item.id).scalar() or 0
    ids = [a.id for a in published_accounts(session, item.id)]
    session.add(db.ItemVersion(item_id=item.id, version=current + 1,
                               account_ids=json.dumps(ids), corroborated=bool(item.corroborated)))


def publish_contribution(session, c, story_id=None, requested_relation=None, *, automatic=False):
    if c.sensitive or c.visibility != "public" or not c.consent:
        raise HTTPException(422, "This account is not eligible for publication.")
    place = session.get(db.Place, c.place_id)
    if place and place.kind == PROPOSED:
        place.kind = "Settlement"
    if story_id:
        item = session.get(db.Item, story_id)
        if not item or item.place_id != c.place_id:
            raise HTTPException(422, "The chosen story is not at this place.")
    else:
        category = c.category
        if category == UNCATEGORISED:
            prediction = categorise.predict(c.title, c.text)
            category = prediction["category"]
        item = db.Item(
            folio=f"Auto-{c.id}" if automatic else _next_folio(session), title=c.title, excerpt=c.text[:240],
            category=category,
            category_source=c.category_source if category == c.category else "auto",
            category_confidence=c.category_confidence,
            place_id=c.place_id, year=datetime.now(timezone.utc).year,
        )
        session.add(item)
        session.flush()
    relation = requested_relation if requested_relation in ("supports", "disagrees") else "supports"
    if not story_id and relation != "supports":
        relation = "supports"  # a story's first account cannot disagree with itself
    session.add(db.Account(
        item_id=item.id, title=c.title, text=c.text, language=c.language,
        source_type=c.source_type, source_label=c.source_label, relation=relation,
        attribution=c.attribution, evidence_url=c.evidence_url, published=True,
    ))
    c.status = "approved"
    c.story_id = item.id
    c.updated_at = _now()
    session.flush()
    # Automatic categorisation safety net for newly published stories
    # whose category is still undetermined.
    if item.category == UNCATEGORISED:
        joined = "\n\n".join(a.text for a in published_accounts(session, item.id))
        prediction = categorise.predict(item.title, joined)
        if not prediction["requires_review"]:
            item.category = prediction["category"]
            item.category_source = "auto"
            item.category_confidence = prediction["confidence"]
    _append_item_version(session, item)


def automatic_review(session: Session, c: db.Contribution, basis: str | None) -> None:
    # Flush first so SQLite serializes writes before comparing against public accounts.
    session.flush()
    candidates = [{"title": title, "text": text} for title, text in session.query(
        db.Account.title, db.Account.text).filter_by(published=True)]
    reason = review_reason(c, candidates, basis)
    if reason:
        c.status = "request_changes"
        decision = "request_changes"
    else:
        publish_contribution(session, c, c.story_id, automatic=True)
        reason = "Passed automatic publication checks. Historical accuracy remains unverified."
        decision = "approve"
    session.add(db.Review(contribution_id=c.id, decision=decision, reason=reason))


@app.post("/api/contributions/{cid}/decide")
def decide_contribution(cid: str, body: DecideIn, request: Request,
                        session: Session = Depends(get_session)):
    steward = require_role(request, session, ("steward", "programmer"))
    c = session.get(db.Contribution, cid)
    if not c:
        raise HTTPException(404, "Contribution not found.")
    if body.decision not in ("approve", "reject", "request_changes", "restrict"):
        raise HTTPException(422, "Unknown decision.")
    if body.decision == "approve":
        if c.status == "approved":
            raise HTTPException(409, "This account is already published.")
        publish_contribution(session, c, body.storyId, body.relation)
    elif body.decision == "reject":
        c.status = "rejected"
    elif body.decision == "request_changes":
        c.status = "request_changes"
    else:
        c.status = "restricted"
    session.add(db.Review(contribution_id=c.id, steward_id=steward.id,
                          decision=body.decision, reason=body.reason))
    session.commit()
    return contribution_detail(session, c)


# --------------------------------------------------------------------------
# Requests (correction / removal tickets)
# --------------------------------------------------------------------------

@app.get("/api/requests/mine")
def my_requests(request: Request, session: Session = Depends(get_session)):
    user = require_user(request, session)
    rows = (session.query(db.Request).filter_by(reported_by=user.id)
            .order_by(db.Request.created_at.desc()).all())
    return [ticket_out(t) for t in rows]


@app.get("/api/requests")
def all_requests(request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("steward", "programmer"))
    rows = session.query(db.Request).order_by(db.Request.created_at.desc()).all()
    return [ticket_out(t) for t in rows]


class ResolveIn(BaseModel):
    decision: str
    reason: str = Field(min_length=5, max_length=1500)


@app.post("/api/requests/{tid}/resolve")
def resolve_request(tid: str, body: ResolveIn, request: Request,
                    session: Session = Depends(get_session)):
    steward = require_role(request, session, ("steward", "programmer"))
    ticket = session.get(db.Request, tid)
    if not ticket:
        raise HTTPException(404, "Request not found.")
    if body.decision == "unpublish":
        if ticket.account_id:
            account = session.get(db.Account, ticket.account_id)
            if account:
                account.published = False
                session.flush()
                item = session.get(db.Item, account.item_id)
                if item:
                    _append_item_version(session, item)
        ticket.status = "unpublished"
    elif body.decision == "dismiss":
        ticket.status = "dismissed"
    else:
        raise HTTPException(422, "Unknown resolution.")
    ticket.response = body.reason
    ticket.resolved_at = _now()
    ticket.resolved_by = steward.id
    session.commit()
    return ticket_out(ticket)


# --------------------------------------------------------------------------
# Witness Lens + corroboration
# --------------------------------------------------------------------------

class LensIn(BaseModel):
    excludedGroups: list[str] = []
    includePending: bool = False


def _lens_pool(session: Session, item: db.Item, include_pending: bool) -> list[db.Account]:
    pool = published_accounts(session, item.id)
    if include_pending:
        pending = (session.query(db.Contribution)
                   .filter_by(status="pending", story_id=item.id, visibility="public", sensitive=False)
                   .all())
        for c in pending:
            pool.append(db.Account(  # transient, never persisted
                title=c.title, text=c.text, language=c.language, source_type=c.source_type,
                source_label=c.source_label, relation="supports", attribution=c.attribution,
                evidence_url=c.evidence_url, published=True,
            ))
            pool[-1].id = f"pending:{c.id}"
    return pool


def _groups(pool: list[db.Account]) -> list[dict]:
    grouped: dict[str, dict] = {}
    for a in pool:
        key, label = _account_group(a)
        g = grouped.setdefault(key, {"id": key, "label": label, "accountIds": []})
        g["accountIds"].append(a.id)
    return list(grouped.values())


@app.post("/api/items/{item_id}/lens")
def lens(item_id: str, body: LensIn, request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("steward", "programmer"))
    item = _get_item(session, item_id)
    pool = _lens_pool(session, item, body.includePending)
    excluded = set(body.excludedGroups or [])
    kept = [a for a in pool if _account_group(a)[0] not in excluded]
    return {
        "groups": _groups(pool),
        "before": support_for(pool, item.corroborated),
        "after": support_for(kept, item.corroborated),
    }


@app.post("/api/items/{item_id}/corroborate")
def corroborate(item_id: str, request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("steward", "programmer"))
    item = _get_item(session, item_id)
    item.corroborated = True
    session.flush()
    _append_item_version(session, item)
    session.commit()
    return item_detail(session, item)


# --------------------------------------------------------------------------
# Programmer console
# --------------------------------------------------------------------------

@app.get("/api/programmer/status")
def programmer_status(request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("programmer",))
    tables = {}
    for name, model in (("users", db.User), ("sessions", db.Session), ("places", db.Place),
                        ("items", db.Item), ("accounts", db.Account),
                        ("contributions", db.Contribution), ("reviews", db.Review),
                        ("requests", db.Request), ("submission_keys", db.SubmissionKey)):
        tables[name] = session.query(func.count(model.id)).scalar()
    provider = db.provider_name()
    path = None
    size = None
    if provider == "sqlite" and db.DEMO_DB_PATH.exists():
        path = str(db.DEMO_DB_PATH)
        size = db.DEMO_DB_PATH.stat().st_size
    database_url = os.environ.get("DATABASE_URL", "") or None
    if database_url and "@" in database_url:
        database_url = database_url.split("@", 1)[0].split(":")[0] + ":***@" + database_url.split("@", 1)[1]
    return {"provider": provider, "path": path, "databaseUrl": database_url,
            "bytes": size, "demo": DEMO, "tables": tables}


@app.get("/api/programmer/users")
def programmer_users(request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("programmer",))
    return [user_out(u) for u in session.query(db.User).order_by(db.User.created_at).all()]


class CreateUserIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    role: str


@app.post("/api/programmer/users", status_code=201)
def programmer_create_user(body: CreateUserIn, request: Request,
                           session: Session = Depends(get_session)):
    require_role(request, session, ("programmer",))
    if body.role not in ("contributor", "steward"):
        raise HTTPException(422, "Programmer accounts are created only by the operator CLI.")
    email = body.email.lower()
    if session.query(db.User).filter_by(email=email).one_or_none():
        raise HTTPException(409, "An account already exists for that email address.")
    user = db.User(name=body.name.strip(), email=email,
                   password_hash=hash_password(body.password), role=body.role)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user_out(user)


def _sql_dump() -> str:
    if db.provider_name() != "sqlite":
        raise HTTPException(501, "SQL backup export is available for the SQLite demo database.")
    lines = []
    with db.engine().connect() as connection:
        for line in connection.connection.iterdump():
            if line.startswith("INSERT INTO sessions") or line.startswith('INSERT INTO "sessions"'):
                continue  # active sessions are never exported
            lines.append(line)
    return "\n".join(lines) + "\n"


@app.post("/api/programmer/backup")
def programmer_backup(request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("programmer",))
    dump = _sql_dump()
    backup_dir = db.RUNTIME_DIR / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    path = backup_dir / f"roots-backup-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.sql"
    path.write_text(dump)
    return {"path": str(path.relative_to(PROJECT_ROOT))}


@app.get("/api/programmer/backup.sql")
def programmer_backup_download(request: Request, session: Session = Depends(get_session)):
    require_role(request, session, ("programmer",))
    return PlainTextResponse(_sql_dump(), media_type="application/sql",
                             headers={"Content-Disposition": 'attachment; filename="roots-backup.sql"'})


class BackfillIn(BaseModel):
    dryRun: bool = False


@app.post("/api/programmer/categorise/backfill")
def categorise_backfill(body: BackfillIn, request: Request,
                        session: Session = Depends(get_session)):
    """Safely categorise existing uncategorised items and contributions.
    Manual categories are preserved; nothing is deleted or overwritten."""
    require_role(request, session, ("steward", "programmer"))
    items = session.query(db.Item).all()
    for item in items:
        item.text = "\n\n".join(a.text for a in published_accounts(session, item.id))  # transient attr for the classifier
    contributions = session.query(db.Contribution).all()
    report = categorise.backfill(items, contributions, dry_run=body.dryRun)
    if not body.dryRun:
        session.commit()
    for item in items:
        if "text" in item.__dict__:
            del item.__dict__["text"]
    return report


# --------------------------------------------------------------------------
# Static shell frontend (the project's own pages)
# --------------------------------------------------------------------------

def _file(rel: str, media: str, cache: str | None = None) -> FileResponse:
    resp = FileResponse(PROJECT_ROOT / rel, media_type=media)
    if cache:
        resp.headers["Cache-Control"] = cache
    return resp


_PAGE_ROUTES = {
    "index": "index.html", "archive": "archive.html", "explore": "explore.html",
    "workspace": "workspace.html", "programmer": "programmer.html",
}


@app.get("/")
def home_page():
    return _file("index.html", "text/html")


for _name, _file_name in _PAGE_ROUTES.items():
    app.add_api_route(f"/{_name}", lambda f=_file_name: _file(f, "text/html"), methods=["GET"], include_in_schema=False)
    app.add_api_route(f"/{_file_name}", lambda f=_file_name: _file(f, "text/html"), methods=["GET"], include_in_schema=False)


@app.get("/app.js", include_in_schema=False)
def _app_js():
    return _file("app.js", "text/javascript")


@app.get("/site.js", include_in_schema=False)
def _site_js():
    return _file("site.js", "text/javascript")


@app.get("/workspace.js", include_in_schema=False)
def _workspace_js():
    return _file("workspace.js", "text/javascript")


@app.get("/styles.css", include_in_schema=False)
def _styles():
    return _file("styles.css", "text/css")


@app.get("/site.css", include_in_schema=False)
def _site_css():
    return _file("site.css", "text/css")


@app.get("/sw.js", include_in_schema=False)
def _sw():
    return _file("sw.js", "text/javascript", cache="no-cache")


@app.get("/integration/roots-api.mjs", include_in_schema=False)
def _api_client():
    return _file("integration/roots-api.mjs", "text/javascript")


@app.get("/integration/world-map.mjs", include_in_schema=False)
def _world_map():
    return _file("integration/world-map.mjs", "text/javascript")


app.mount("/assets", StaticFiles(directory=PROJECT_ROOT / "assets", check_dir=False), name="assets")


# --------------------------------------------------------------------------
# Startup: create schema, seed an empty demo database, and run the safe
# automatic-categorisation pass over any uncategorised records.
# --------------------------------------------------------------------------

# Startup logic moved to _lifespan above.
