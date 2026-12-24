"""Resolve contributor-supplied geography inside the submission transaction."""
import hashlib
import json
import unicodedata

from pydantic import BaseModel, Field, field_validator
from fastapi import HTTPException
from . import gazetteer
from sqlalchemy.dialects.sqlite import insert

from . import db

PROPOSED = "Proposed location"


def normalized(value: str) -> str:
    return unicodedata.normalize("NFC", " ".join(value.split())).casefold()


class Location(BaseModel):
    name: str = Field(default="", max_length=120)
    mapId: int | None = Field(default=None, ge=-2147483648, le=2147483647)
    district: str = Field(default="", max_length=80)
    state: str = Field(default="", max_length=80)
    country: str = Field(min_length=2, max_length=80)

    @field_validator("*", mode="before")
    @classmethod
    def clean(cls, value):
        return " ".join(value.split()) if isinstance(value, str) else value

    def resolve(self, session, *, save: bool) -> str:
        if not self.name and not self.district:
            raise HTTPException(422, "Enter your city, locality or district.")
        result = gazetteer.lookup(self.country, self.state, self.district, self.name)
        match = result.get("match")
        if self.mapId is not None:
            selected = gazetteer.by_id(self.mapId)
            if not selected or gazetteer.country_keys().get(gazetteer.key(self.country)) != gazetteer.country_keys().get(gazetteer.key(selected["country"])):
                raise HTTPException(422, "Choose a listed city in the same country.")
            if selected in result["choices"]:
                match = selected
            elif selected["precision"] == "city" and not match:
                match = dict(selected, precision="nearby")
            else:
                raise HTTPException(422, "Check the map location again.")
        if not match:
            raise HTTPException(422, "Check your country and choose the nearest listed city. Keep the original place in your contribution.")
        fields = self.model_dump(exclude={"mapId"})
        fields["name"] = self.name or self.district
        fields["country"] = match["country"]
        key = {k: normalized(v) for k, v in fields.items()}
        fields.update(latitude=match["latitude"], longitude=match["longitude"])
        # Include the selected point so one contributor cannot move another's pin.
        encoded = json.dumps(key, sort_keys=True).encode()
        place_id = f"atlas:{match['precision']}:{match['id']}:" + hashlib.sha256(encoded).hexdigest()
        if save:
            if session.get_bind().dialect.name == "postgresql":
                from sqlalchemy.dialects.postgresql import insert as upsert
            else:
                upsert = insert
            stmt = upsert(db.Place.__table__).values(id=place_id, kind=PROPOSED, **fields)
            session.execute(stmt.on_conflict_do_nothing(index_elements=["id"]))
        return place_id
