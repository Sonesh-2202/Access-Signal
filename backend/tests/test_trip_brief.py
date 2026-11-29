"""Trip brief for a saved route: status, the barriers it passes, read-only behaviour and ownership.
Uses the synthetic grid from conftest, so no real map data or model is involved."""
from datetime import UTC, datetime

from app.models import Issue, Notification, Place, PlaceAccessibility, Report, SavedCorridor
from app.services.routing.engine import Router
from tests.conftest import GRID_LAT, GRID_LNG, STEP, login, make_user

ORIGIN = (GRID_LAT, GRID_LNG)
DEST = (GRID_LAT + 4 * STEP, GRID_LNG + 4 * STEP)
WHEN = datetime(2026, 1, 1, 9, tzinfo=UTC)


def _corridor(db, user, origin=ORIGIN, destination=DEST, profile="standard") -> SavedCorridor:
    c = SavedCorridor(user_id=user.id, name="Home to work", origin_lat=origin[0], origin_lng=origin[1],
                      destination_lat=destination[0], destination_lng=destination[1], profile=profile)
    db.add(c)
    db.commit()
    return c


def _barrier_on_route(db, confirmed: bool) -> Report:
    route = Router(db).route(ORIGIN, DEST, "standard", False, alternatives=0)["routes"][0]
    pts = route["geometry"]["coordinates"]
    lng, lat = pts[len(pts) // 2]
    r = Report(lat=lat, lng=lng, category="ramp", subcategory="blocked_ramp", status="open",
               severity_score=0.8, confidence_score=0.8, description="Blocked ramp", reported_at=WHEN)
    db.add(r)
    db.commit()
    if confirmed:
        db.add(Issue(report_id=r.id, status="confirmed"))
        db.commit()
    return r


def test_clear_when_nothing_is_reported(client, db, grid):
    user = make_user(db, "clear@example.org")
    c = _corridor(db, user)
    r = client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, user.email))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "clear"
    assert body["barriers_on_route"] == [] and body["outages_near_walk"] == []
    assert body["distance_m"] and body["distance_m"] > 0
    assert body["checked_at"]


def test_a_barrier_on_the_shortest_walk_is_avoided_and_the_route_stays_clear(client, db, grid):
    # The grid has parallel paths, so the router goes around a confirmed barrier. The brief says so.
    user = make_user(db, "avoided@example.org")
    c = _corridor(db, user)
    report = _barrier_on_route(db, confirmed=True)
    body = client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, user.email)).json()
    assert body["status"] == "clear"
    assert body["barriers_on_route"] == []
    assert [b["report_id"] for b in body["barriers_avoided"]] == [report.id]
    assert any("avoids" in reason for reason in body["reasons"])


def test_an_out_of_service_feature_near_the_walk_means_caution(client, db, grid):
    user = make_user(db, "outage@example.org")
    c = _corridor(db, user)
    place = Place(lat=GRID_LAT, lng=GRID_LNG, name="Corner Station", place_type="transit_station")
    db.add(place)
    db.commit()
    db.add(PlaceAccessibility(place_id=place.id, feature_type="elevator", status="unavailable", source="report",
                              assessed_at=WHEN))
    db.commit()
    body = client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, user.email)).json()
    assert body["status"] == "caution"
    [outage] = body["outages_near_walk"]
    assert outage["place_name"] == "Corner Station"
    assert "out of service" in outage["label"]


def test_blocked_when_the_points_are_outside_the_mapped_network(client, db, grid):
    user = make_user(db, "blocked@example.org")
    c = _corridor(db, user, origin=(0.0, 0.0), destination=(0.0, 0.001))
    body = client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, user.email)).json()
    assert body["status"] == "blocked"
    assert body["reasons"] and body["distance_m"] is None


def test_brief_is_read_only(client, db, grid):
    user = make_user(db, "readonly@example.org")
    c = _corridor(db, user)
    _barrier_on_route(db, confirmed=True)
    before = (db.query(Report).count(), db.query(Issue).count(), db.query(Notification).count(),
              c.last_checked_at, c.fingerprint)
    client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, user.email))
    db.expire_all()
    after = (db.query(Report).count(), db.query(Issue).count(), db.query(Notification).count(),
             c.last_checked_at, c.fingerprint)
    assert before == after


def test_brief_is_private_to_its_owner(client, db, grid):
    owner = make_user(db, "owner@example.org")
    other = make_user(db, "other@example.org")
    c = _corridor(db, owner)
    r = client.get(f"/api/alerts/corridors/{c.id}/brief", headers=login(client, other.email))
    assert r.status_code == 404


def test_brief_needs_sign_in(client, db, grid):
    user = make_user(db, "anon@example.org")
    c = _corridor(db, user)
    assert client.get(f"/api/alerts/corridors/{c.id}/brief").status_code == 401
