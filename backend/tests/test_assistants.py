"""The AI assistants: route clarification, report intake, trip briefing, staff message polish and the
planning assistant. Every model call goes to the local fake OpenAI server, never to a real provider.
Each assistant is read-only: the tests check that no report or issue row is written."""

import pytest
from sqlalchemy import func, select

from app.core.config import get_settings
from app.models import Issue, Place, Report, SavedCorridor, User
from app.services.ai.classifier import reset_chain
from app.services.ai.polish import polish_message
from tests.conftest import GRID_LAT, GRID_LNG, STEP
from tests.fake_openai import FakeOpenAI

KEY = "test-key-a1b2c3d4e5f6abcdef"
WEST = (GRID_LAT, GRID_LNG)
EAST = (GRID_LAT + 4 * STEP, GRID_LNG + 4 * STEP)
INTENT = {
    "profile": "wheelchair", "start": "Grid West Corner", "end": "Grid East Corner",
    "avoid_features": [], "max_detour_pct": None, "max_incline": None,
}


@pytest.fixture
def fake():
    server = FakeOpenAI().start()
    yield server
    server.stop()


@pytest.fixture
def ai(fake, monkeypatch, fresh_chain):
    """A server-side Nebius tier pointed at the fake server."""
    s = get_settings()
    monkeypatch.setattr(s, "nebius_api_key", KEY)
    monkeypatch.setattr(s, "nebius_api_base", fake.base)
    reset_chain()
    fake.route_intent_reply = dict(INTENT)
    fake.reply = "The walk is about 440 metres and avoids no reported barriers [T1]."
    return fake


def _place(db, name: str, lat: float, lng: float) -> Place:
    p = Place(lat=lat, lng=lng, name=name, place_type="other")
    db.add(p)
    db.commit()
    return p


def _count_reports_and_issues(db) -> tuple[int, int]:
    return (db.scalar(select(func.count()).select_from(Report)) or 0,
            db.scalar(select(func.count()).select_from(Issue)) or 0)


# ------------------------------------------------------------------ route clarification

def test_ambiguous_start_returns_candidates_and_a_chosen_id_plans_the_route(client, db, grid, ai, user_headers):
    _place(db, "Grid West Corner", *WEST)
    _place(db, "Grid West Corner", WEST[0] + STEP / 10, WEST[1])  # a second place with the same name
    _place(db, "Grid East Corner", *EAST)

    text = "Step-free from Grid West Corner to Grid East Corner"
    r = client.post("/api/routing/describe", headers=user_headers, json={"text": text})
    assert r.status_code == 200, r.text
    route = r.json()["route"]
    assert route["status"] == "needs_choice"
    assert route["choice_side"] == "start"
    assert len(route["choices"]) == 2
    assert r.json()["answer"].startswith("More than one place matches")

    chosen = route["choices"][0]["id"]
    r2 = client.post("/api/routing/describe", headers=user_headers,
                     json={"text": text, "start_place_id": chosen})
    assert r2.status_code == 200, r2.text
    assert r2.json()["route"]["status"] == "planned"
    assert r2.json()["route"]["start"]["id"] == chosen


def test_unknown_place_id_is_ignored_and_the_name_must_resolve(client, db, grid, ai, user_headers):
    _place(db, "Grid West Corner", *WEST)
    _place(db, "Grid East Corner", *EAST)
    r = client.post("/api/routing/describe", headers=user_headers,
                    json={"text": "Step-free from Grid West Corner to Grid East Corner", "start_place_id": "no-such-id"})
    assert r.status_code == 200, r.text
    assert r.json()["route"]["status"] == "planned"


# ------------------------------------------------------------------ report intake

def test_report_intake_asks_a_question_and_writes_nothing(client, db, ai, user_headers):
    ai.reply = {"reply": "Which ramp is blocked, and where is it?", "draft": None}
    before = _count_reports_and_issues(db)
    r = client.post("/api/reports/assist", headers=user_headers,
                    json={"messages": [{"role": "user", "content": "There is a blocked ramp"}]})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["reply"] == "Which ramp is blocked, and where is it?"
    assert body["draft"] is None
    assert body["source"] == "nebius"
    assert _count_reports_and_issues(db) == before


def test_report_intake_returns_a_draft_for_the_reporter_to_review(client, db, ai, user_headers):
    ai.reply = {"reply": "Please review this draft before filing.",
                "draft": "The curb ramp on the north side is blocked by a parked delivery truck."}
    r = client.post("/api/reports/assist", headers=user_headers,
                    json={"messages": [{"role": "user", "content": "curb ramp, truck parked on it"}]})
    assert r.status_code == 200, r.text
    assert r.json()["draft"].startswith("The curb ramp")


def test_report_intake_rejects_a_reply_that_is_not_the_schema(client, db, ai, user_headers):
    ai.reply = {"reply": "ok", "draft": None, "extra": "not allowed"}
    r = client.post("/api/reports/assist", headers=user_headers,
                    json={"messages": [{"role": "user", "content": "blocked ramp"}]})
    assert r.status_code == 422


def test_report_intake_needs_cloud_ai(client, user_headers):
    r = client.post("/api/reports/assist", headers=user_headers,
                    json={"messages": [{"role": "user", "content": "blocked ramp"}]})
    assert r.status_code == 503


def test_report_intake_needs_sign_in(client):
    r = client.post("/api/reports/assist", json={"messages": [{"role": "user", "content": "blocked ramp"}]})
    assert r.status_code in (401, 403)


# ------------------------------------------------------------------ trip briefing

def _saved_corridor(db, email: str) -> SavedCorridor:
    user = db.scalar(select(User).where(User.email == email))
    c = SavedCorridor(user_id=user.id, name="Home to work", origin_lat=WEST[0], origin_lng=WEST[1],
                      destination_lat=EAST[0], destination_lng=EAST[1], profile="wheelchair")
    db.add(c)
    db.commit()
    return c


def test_briefing_summarises_the_brief_and_changes_nothing(client, db, grid, ai, user_headers):
    c = _saved_corridor(db, "reporter@example.org")
    ai.reply = "Clear. No reported barriers are on this walk."
    before = _count_reports_and_issues(db)
    r = client.post(f"/api/alerts/corridors/{c.id}/briefing", headers=user_headers)
    assert r.status_code == 200, r.text
    assert r.json()["text"].startswith("Clear.")
    assert r.json()["source"] == "nebius"
    assert _count_reports_and_issues(db) == before


def test_briefing_is_private_to_the_owner(client, db, grid, ai, user_headers, manager_headers):
    c = _saved_corridor(db, "reporter@example.org")
    r = client.post(f"/api/alerts/corridors/{c.id}/briefing", headers=manager_headers)
    assert r.status_code == 404


# ------------------------------------------------------------------ staff message polish

def test_polish_rewrites_the_text_only(ai, db):
    ai.reply = "Thank you for your patience. The ramp still needs an inspection."
    out = polish_message("still no inspection on the ramp, chase them")
    assert out.text.startswith("Thank you")
    assert out.source == "nebius"


def test_polish_endpoint_needs_a_manager(client, db, ai, user_headers):
    r = client.post("/api/issues/not-a-real-id/nudge/polish", headers=user_headers, json={"message": "chase them"})
    assert r.status_code == 403


def test_polish_endpoint_404s_for_an_unknown_issue(client, ai, manager_headers):
    r = client.post("/api/issues/not-a-real-id/nudge/polish", headers=manager_headers, json={"message": "chase them"})
    assert r.status_code == 404


# ------------------------------------------------------------------ planning assistant

def _ids(db) -> tuple[str, str]:
    west = db.scalar(select(Place).where(Place.name == "Grid West Corner")).id
    east = db.scalar(select(Place).where(Place.name == "Grid East Corner")).id
    return west, east


def test_assistant_runs_tools_then_answers(client, db, grid, ai, user_headers):
    _place(db, "Grid West Corner", *WEST)
    _place(db, "Grid East Corner", *EAST)
    west, east = _ids(db)
    ai.queue = [
        {"tool": "find_places", "args": {"query": "Grid West Corner"}, "answer": None},
        {"tool": "plan_route", "args": {"start_id": west, "end_id": east, "profile": "wheelchair"}, "answer": None},
        {"tool": None, "args": {}, "answer": "The walk is about 440 metres from Grid West Corner to Grid East Corner."},
    ]
    r = client.post("/api/assistant/ask", headers=user_headers,
                    json={"question": "How far is it from Grid West Corner to Grid East Corner?"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert [s["tool"] for s in body["steps"]] == ["find_places", "plan_route"]
    assert body["answer"].startswith("The walk is about")
    assert body["source"] == "nebius"


def test_assistant_stops_after_four_tool_calls(client, db, grid, ai, user_headers):
    ai.queue = [{"tool": "list_corridors", "args": {}, "answer": None} for _ in range(4)]
    r = client.post("/api/assistant/ask", headers=user_headers, json={"question": "What are my saved routes?"})
    assert r.status_code == 422
    assert "a few steps" in r.json()["detail"]


def test_assistant_rejects_a_tool_it_does_not_have(client, db, ai, user_headers):
    ai.queue = [{"tool": "delete_everything", "args": {}, "answer": None}]
    r = client.post("/api/assistant/ask", headers=user_headers, json={"question": "clean up my data"})
    assert r.status_code == 422


def test_assistant_reports_an_unknown_place_id_without_crashing(client, db, grid, ai, user_headers):
    _place(db, "Grid West Corner", *WEST)
    _place(db, "Grid East Corner", *EAST)
    ai.queue = [
        {"tool": "plan_route", "args": {"start_id": "bogus", "end_id": "bogus", "profile": "wheelchair"}, "answer": None},
        {"tool": None, "args": {}, "answer": "I could not find that place. Try its name."},
    ]
    r = client.post("/api/assistant/ask", headers=user_headers, json={"question": "route between two bogus places"})
    assert r.status_code == 200, r.text
    assert r.json()["steps"][0]["summary"] == "unknown place id"


def test_assistant_can_see_only_the_owners_saved_routes(client, db, grid, ai, user_headers, manager_headers):
    c = _saved_corridor(db, "reporter@example.org")
    ai.queue = [
        {"tool": "corridor_brief", "args": {"corridor_id": c.id}, "answer": None},
        {"tool": None, "args": {}, "answer": "Done."},
    ]
    r = client.post("/api/assistant/ask", headers=manager_headers, json={"question": "is my walk clear?"})
    assert r.status_code == 200, r.text
    assert "not found" in r.json()["steps"][0]["summary"]


def test_assistant_needs_cloud_ai(client, user_headers):
    r = client.post("/api/assistant/ask", headers=user_headers, json={"question": "How far is the park?"})
    assert r.status_code == 503
