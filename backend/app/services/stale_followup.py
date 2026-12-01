"""Stale issue follow-up drafts for staff (Task #57).

Read-only check: finds unresolved issues that have gone untouched past a threshold
(default 7 days) and drafts polite follow-up messages for staff to review, edit,
and approve. Nothing is sent or logged until a staff member explicitly approves it."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.domain.taxonomy import subcategory_info
from app.models import Issue, Report

DEFAULT_STALE_DAYS = 7
ACTIVE_STATUSES = ("reported", "under_review", "confirmed", "assigned", "in_progress", "reverification")


@dataclass
class StaleDraft:
    issue: Issue
    age_days: int
    reason: str
    recommended_action: str
    draft_message: str


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


def _draft_for(issue: Issue, age_days: int, label: str, where: str) -> tuple[str, str, str]:
    status = issue.status
    if status == "reported":
        reason = f"Newly reported {age_days} days ago with no triage update."
        action = "Review evidence and move to Under review or Confirmed."
        msg = (
            f"Follow-up requested: {label} at {where} was reported {age_days} days ago and "
            "still awaits initial staff review."
        )
    elif status == "under_review":
        reason = f"In Under review for {age_days} days without confirmation."
        action = "Confirm the barrier or request additional field check."
        msg = (
            f"Review check-in: {label} at {where} has been under review for {age_days} days. "
            "Please share an update or confirm status."
        )
    elif status == "confirmed":
        reason = f"Confirmed {age_days} days ago but not yet assigned to a crew."
        action = "Assign to an infrastructure manager or agency liaison."
        msg = (
            f"Assignment needed: Confirmed {label} at {where} has waited {age_days} days "
            "without an assignee."
        )
    elif status == "assigned":
        who = issue.assignee.display_name if issue.assignee else "assigned team"
        reason = f"Assigned to {who} {age_days} days ago with no progress update."
        action = "Check work schedule with the assignee and move to In progress."
        msg = (
            f"Status check for {who}: {label} at {where} was assigned {age_days} days ago. "
            "Please post a field schedule update."
        )
    elif status == "in_progress":
        who = issue.assignee.display_name if issue.assignee else "field crew"
        reason = f"Work marked In progress {age_days} days ago with no update."
        action = "Confirm repair progress or record an expected completion note."
        msg = (
            f"Repair progress check ({who}): {label} at {where} has been in progress for "
            f"{age_days} days. Please confirm whether work is ongoing or ready to resolve."
        )
    else:  # reverification
        reason = f"Awaiting community reverification for {age_days} days."
        action = "Follow up on site check or confirm repair status."
        msg = (
            f"Verification reminder: Repair for {label} at {where} has awaited reverification "
            f"for {age_days} days."
        )
    return reason, action, msg


def find_stale_drafts(db: Session, *, stale_days: int = DEFAULT_STALE_DAYS,
                      limit: int = 25, now: datetime | None = None) -> list[StaleDraft]:
    """Return stale unresolved issues with deterministic follow-up drafts. Read-only."""
    now = now or datetime.now(UTC)
    cutoff = now - timedelta(days=stale_days)
    stmt = (
        select(Issue)
        .join(Report, Issue.report_id == Report.id)
        .where(
            Issue.deleted_at.is_(None),
            Report.deleted_at.is_(None),
            Issue.status.in_(ACTIVE_STATUSES),
            Issue.updated_at <= cutoff,
        )
        .options(selectinload(Issue.report), selectinload(Issue.assignee))
        .order_by(Issue.updated_at.asc())
        .limit(limit)
    )
    rows = db.scalars(stmt).all()
    drafts: list[StaleDraft] = []
    for issue in rows:
        updated = _as_utc(issue.updated_at)
        age_days = max(stale_days, int((now - updated).total_seconds() // 86400))
        info = subcategory_info(issue.report.category, issue.report.subcategory)
        where = issue.report.address or f"{issue.report.lat:.4f}, {issue.report.lng:.4f}"
        reason, action, msg = _draft_for(issue, age_days, info["label"], where)
        drafts.append(StaleDraft(
            issue=issue,
            age_days=age_days,
            reason=reason,
            recommended_action=action,
            draft_message=msg,
        ))
    return drafts
