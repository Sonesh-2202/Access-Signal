"""Trip brief for a saved route: is the walk still clear, and why. Deterministic and read-only.

It plans the saved route with the saved profile, lists the reported barriers that route still
passes, and lists open confirmed reports and out-of-service features near the shortest walk.
That walk is where a barrier would hurt the person, even when the profile routes around it.
No model is involved, and nothing is written to the database."""
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Issue, Place, PlaceAccessibility, Report, SavedCorridor
from app.services.alerts.matching import (
    CONFIRMED_ISSUE_STATES,
    OUTAGE_FEATURES,
    OUTAGE_NEAR_M,
    ROUTE_NEAR_M,
    near_route,
)
from app.services.alerts.check import barrier_label
from app.services.places import feature_label
from app.services.routing.engine import Router, RoutingError


@dataclass
class BriefBarrier:
    report_id: str
    label: str
    reported_at: datetime | None


@dataclass
class BriefOutage:
    label: str
    place_name: str


@dataclass
class TripBrief:
    status: str  # clear, caution, blocked
    headline: str
    reasons: list[str] = field(default_factory=list)
    distance_m: float | None = None
    duration_min: float | None = None
    barriers_on_route: list[BriefBarrier] = field(default_factory=list)
    barriers_avoided: list[BriefBarrier] = field(default_factory=list)
    outages_near_walk: list[BriefOutage] = field(default_factory=list)


def build_trip_brief(db: Session, c: SavedCorridor, now: datetime) -> TripBrief:
    origin = (c.origin_lat, c.origin_lng)
    destination = (c.destination_lat, c.destination_lng)
    router = Router(db, now=now)

    try:
        plan = router.route(origin, destination, c.profile, False, alternatives=0)
    except RoutingError as e:
        return TripBrief(
            status="blocked",
            headline="No route meets this saved profile right now.",
            reasons=[str(e)],
        )

    route = plan["routes"][0]
    on_route_ids: dict[str, str] = {}
    for seg in route["segments"]:
        for b in seg["barriers"]:
            on_route_ids.setdefault(b["report_id"], b["label"])

    walk = router.shortest_walk_coords(origin, destination) or route["geometry"]["coordinates"]

    # Confirmed, open reports near the shortest walk, with their dates.
    near_walk = []
    rows = db.execute(
        select(Report, Issue.status).join(Issue, Issue.report_id == Report.id).where(
            Report.deleted_at.is_(None), Report.status == "open", Report.duplicate_of.is_(None))
    ).all()
    for report, issue_status in rows:
        if issue_status not in CONFIRMED_ISSUE_STATES:
            continue
        if near_route(report.lat, report.lng, walk, ROUTE_NEAR_M):
            near_walk.append(report)

    report_by_id = {r.id: r for r in near_walk}
    missing = [rid for rid in on_route_ids if rid not in report_by_id]
    if missing:
        for r in db.scalars(select(Report).where(Report.id.in_(missing))).all():
            report_by_id[r.id] = r

    barriers_on_route = [
        BriefBarrier(rid, on_route_ids[rid], report_by_id[rid].reported_at if rid in report_by_id else None)
        for rid in on_route_ids
    ]
    barriers_avoided = [
        BriefBarrier(r.id, barrier_label(r), r.reported_at)
        for r in near_walk if r.id not in on_route_ids
    ]

    outages = []
    feature_rows = db.execute(
        select(PlaceAccessibility, Place).join(Place, PlaceAccessibility.place_id == Place.id).where(
            PlaceAccessibility.feature_type.in_(OUTAGE_FEATURES),
            PlaceAccessibility.status == "unavailable")
    ).all()
    for feature, place in feature_rows:
        if near_route(place.lat, place.lng, walk, OUTAGE_NEAR_M):
            outages.append(BriefOutage(label=f"{feature_label(feature.feature_type)} out of service",
                                       place_name=place.name))

    reasons = []
    if barriers_on_route:
        reasons.append(f"The saved {c.profile} route still passes {len(barriers_on_route)} reported barrier"
                       f"{'s' if len(barriers_on_route) != 1 else ''}.")
    if outages:
        many = len(outages) != 1
        reasons.append(f"{len(outages)} accessibility feature{'s' if many else ''} near the walk "
                       f"{'are' if many else 'is'} out of service.")
    if barriers_avoided:
        reasons.append(f"The route avoids {len(barriers_avoided)} confirmed barrier"
                       f"{'s' if len(barriers_avoided) != 1 else ''} near the shortest walk.")

    if barriers_on_route or outages:
        status, headline = "caution", "Check before you set out."
    else:
        status, headline = "clear", "No confirmed barriers on this saved route."

    return TripBrief(
        status=status,
        headline=headline,
        reasons=reasons,
        distance_m=route["distance_m"],
        duration_min=route["duration_min"],
        barriers_on_route=barriers_on_route,
        barriers_avoided=barriers_avoided,
        outages_near_walk=outages,
    )
