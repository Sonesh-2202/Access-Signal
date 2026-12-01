"""Read-only check for stale unresolved issues that need staff follow-up.

    python -m scripts.check_stale

Prints counts only (no descriptions, addresses or personal data). Drafts are shown in the
staff Dashboard where an infrastructure manager approves each follow-up before it is logged."""

import argparse

from app.core.database import SessionLocal
from app.services.stale_followup import DEFAULT_STALE_DAYS, find_stale_drafts


def main() -> int:
    parser = argparse.ArgumentParser(description="Check for stale unresolved accessibility issues.")
    parser.add_argument("--days", type=int, default=DEFAULT_STALE_DAYS, help="Days since last update (default 7)")
    args = parser.parse_args()
    with SessionLocal() as db:
        drafts = find_stale_drafts(db, stale_days=max(1, args.days), limit=200)
    by_status: dict[str, int] = {}
    for d in drafts:
        by_status[d.issue.status] = by_status.get(d.issue.status, 0) + 1
    summary = ", ".join(f"{k}: {v}" for k, v in sorted(by_status.items())) or "none"
    print(f"stale issues (>={max(1, args.days)}d): {len(drafts)} ({summary})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
