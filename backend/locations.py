from typing import Annotated, Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, HttpUrl, StringConstraints

from db import database

router = APIRouter()
LOCATION_COLUMNS = "id, name, hyperlink, region, area"


class StoreLocation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    hyperlink: HttpUrl
    region: Literal["northGoa", "southGoa"]


@router.get("/api/locations")
def list_locations(response: Response):
    response.headers["Cache-Control"] = "no-store"
    with database() as db:
        return db.execute(f"""
            SELECT {LOCATION_COLUMNS} FROM eldersons.store_locations ORDER BY region, position
        """).fetchall()
