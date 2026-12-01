"""Stale issue follow-up drafts (Task #57): read-only detection, staff-only access, and approval logging."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select

from app.models import Issue, IssueHistory, Notification, Report, User


def _seed_issue(db, *, status: str = "reported", days_old: int = 10, assigned_to: str | None = None) -> Issue:
    now = datetime.now(UTC)
    when = now - timedelta(days=days_old)
    rep = Report(
        lat=40.735, lng=-73.99, address="Union Square West",
        category="curb_ramp", subcategory="blocked_ramp",
        status="open" if status != "resolved" else "resolved",
        severity_score=0.8, confidence_score=0.6,
        description="Delivery pallets blocking the curb ramp.",
        reported_at=when,
    )
    db.add(rep)
    db.flush()
    issue = Issue(
        report_id=rep.id, status=status, priority="high",
        assigned_to=assigned_to, created_at=when, updated_at=when,
    )
    db.add(issue)
    db.commit()
    return issue


def test_stale_drafts_requires_staff(client, user_headers):
    assert client.get("/api/issues/stale-drafts").status_code == 401
    assert client.get("/api/issues/stale-drafts", headers=user_headers).status_code == 403


def test_stale_drafts_returns_old_unresolved_issues_without_writing(client, db, manager_headers):
    stale = _seed_issue(db, status="reported", days_old=12)
    _seed_issue(db, status="reported", days_old=2)   # fresh, not stale
    _seed_issue(db, status="resolved", days_old=20)  # resolved, ignored

    before_hist = db.scalar(select(func.count()).select_from(IssueHistory)) or 0
    before_notif = db.scalar(select(func.count()).select_from(Notification)) or 0

    r = client.get("/api/issues/stale-drafts", headers=manager_headers)
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 1
    assert items[0]["issue"]["id"] == stale.id
    assert items[0]["age_days"] >= 12
    assert items[0]["source"] == "rules"
    assert "Union Square West" in items[0]["draft_message"]

    assert (db.scalar(select(func.count()).select_from(IssueHistory)) or 0) == before_hist
    assert (db.scalar(select(func.count()).select_from(Notification)) or 0) == before_notif


def test_nudge_requires_approval_and_records_history_and_privacy_safe_inbox(client, db, manager_headers):
    assignee = User(email="crew@example.org", password_hash="x", display_name="Crew Lead", role="infrastructure_manager")
    db.add(assignee)
    db.commit()

    issue = _seed_issue(db, status="assigned", days_old=9, assigned_to=assignee.id)
    r = client.post(
        f"/api/issues/{issue.id}/nudge",
        headers=manager_headers,
        json={"message": "Checking on scheduled repair window for next week."},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["issue_id"] == issue.id
    assert body["notified_assignee"] is True

    hist = db.scalars(select(IssueHistory).where(IssueHistory.issue_id == issue.id)).all()
    assert any("Follow-up nudge: Checking on scheduled repair window" in (h.notes or "") for h in hist)

    notif = db.scalar(select(Notification).where(Notification.user_id == assignee.id))
    assert notif is not None
    # Privacy: notification carries no street address or report text.
    assert "Union Square" not in notif.title and "Union Square" not in notif.body
    assert "pallets" not in notif.body
