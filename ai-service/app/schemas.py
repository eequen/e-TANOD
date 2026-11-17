"""Pydantic schemas for the situation-brief and broadcast-draft exchanges.

Field aliases are camelCase because the ASP.NET backend serialises JSON with
camelCase property names; populate_by_name also accepts snake_case callers.
"""

from typing import Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Period(CamelModel):
    disaster: str = "All"
    date_from: str = Field(default="", alias="from")
    date_to: str = Field(default="", alias="to")


class Totals(CamelModel):
    reports: int = 0
    counted: int = 0
    pending: int = 0
    verified: int = 0
    resolved: int = 0
    rejected: int = 0
    affected_families: int = 0
    affected_persons: int = 0
    active_clusters: int = 0


class CountItem(CamelModel):
    key: str = "Unknown"
    reports: int = 0
    persons: int = 0
    pending: int = 0


class ClusterItem(CamelModel):
    cluster_id: str = ""
    disaster_type: Optional[str] = None
    zone: Optional[str] = None
    report_count: int = 0
    priority: str = "Green"
    status: str = "Submitted"


class ReportItem(CamelModel):
    ticket: str = ""
    zone: Optional[str] = None
    disaster_type: Optional[str] = None
    priority: str = "Green"
    status: str = "Submitted"
    created_at: str = ""


class Census(CamelModel):
    households: int = 0
    residents: int = 0
    seniors: int = 0
    pwd: int = 0


class Vulnerable(CamelModel):
    seniors: int = 0
    pwd: int = 0


class SituationContext(CamelModel):
    barangay: str = ""
    city: str = ""
    province: str = ""
    generated_at: str = ""
    period: Period = Field(default_factory=Period)
    totals: Totals = Field(default_factory=Totals)
    by_disaster: List[CountItem] = Field(default_factory=list)
    by_zone: List[CountItem] = Field(default_factory=list)
    by_priority: List[CountItem] = Field(default_factory=list)
    clusters: List[ClusterItem] = Field(default_factory=list)
    recent_reports: List[ReportItem] = Field(default_factory=list)
    census: Census = Field(default_factory=Census)
    vulnerable_affected: Vulnerable = Field(default_factory=Vulnerable)


class BriefResponse(CamelModel):
    mode: str = "fallback"
    model: Optional[str] = None
    brief: str = ""
    generated_at: str = ""
    note: Optional[str] = None


# --- Broadcast draft -------------------------------------------------------


class BroadcastLocation(CamelModel):
    """Target zone resolved from the coordinates the admin drew on the map."""

    type: str = "circle"  # circle | polygon | purok
    puroks: List[str] = Field(default_factory=list)
    center_lat: Optional[float] = None
    center_lng: Optional[float] = None
    radius_m: Optional[float] = None
    area_km2: float = 0.0
    households: int = 0
    residents: int = 0


class BroadcastContext(CamelModel):
    kind: str = "Advisory"
    barangay: str = ""
    city: str = ""
    province: str = ""
    generated_at: str = ""
    location: BroadcastLocation = Field(default_factory=BroadcastLocation)
    incidents: Dict[str, int] = Field(default_factory=dict)


class BroadcastDraft(CamelModel):
    title: str = ""
    message: str = ""
    note: Optional[str] = None
