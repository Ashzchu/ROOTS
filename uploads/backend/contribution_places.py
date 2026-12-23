"""Resolve contributor-supplied geography inside the submission transaction."""
import hashlib
import json
import unicodedata

from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert

from . import db

PROPOSED = "Proposed location"


def normalized(value: str) -> str:
    return unicodedata.normalize("NFC", " ".join(value.split())).casefold()


class Location(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    district: str = Field(default="", max_length=80)
    state: str = Field(default="", max_length=80)
    country: str = Field(min_length=2, max_length=80)

    @field_validator("*", mode="before")
    @classmethod
    def clean(cls, value):
        return " ".join(value.split()) if isinstance(value, str) else value

    def resolve(self, session, *, save: bool) -> str:
        fields = self.model_dump()
        key = {k: normalized(v) for k, v in fields.items()}
        # Require agreement on every supplied field. Never guess between namesakes.
        known = session.scalars(select(db.Place).where(db.Place.kind != PROPOSED))
        matches = [p.id for p in known if all(
            not value or normalized(getattr(p, field)) == value for field, value in key.items()
        )]
        if len(matches) == 1:
            return matches[0]

        encoded = json.dumps(key, sort_keys=True).encode()
        place_id = "submitted-" + hashlib.sha256(encoded).hexdigest()
        if save:
            if session.get_bind().dialect.name == "postgresql":
                from sqlalchemy.dialects.postgresql import insert as upsert
            else:
                upsert = insert
            stmt = upsert(db.Place.__table__).values(id=place_id, kind=PROPOSED, **fields)
            session.execute(stmt.on_conflict_do_nothing(index_elements=["id"]))
        return place_id
