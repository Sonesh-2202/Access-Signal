"""The one sign-in account for judges, kept in the database.

The seeded community members and staff exist only as authors of the sample reports.
They have no usable password, so nobody can sign in as them."""
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import User

log = logging.getLogger(__name__)

# Not a bcrypt hash, so verify_password() always returns False for it.
NO_LOGIN = "!no-login"

# Emails of accounts created by older seeds, which shared a published password.
SEED_PERSONA_EMAILS = (
    "admin@city.example.org",
    "dana.whitfield@city.example.org",
    "marcus.oyelaran@city.example.org",
    "priya.raman@example.org",
    "tomas.rivera@example.org",
    "june.park@example.org",
    "eli.brennan@example.org",
    "ana.sousa@example.org",
    "kwame.asante@example.org",
    "rosa.delgado@example.org",
)


def ensure_judge_account(db: Session) -> None:
    """Create the judge account if it is missing and close sign-in for seed personas. Idempotent."""
    s = get_settings()
    email = s.judge_email.lower()
    judge = db.scalar(select(User).where(User.email == email))
    if judge is None:
        db.add(User(email=email, display_name="Judge", role="admin", password_hash=hash_password(s.judge_password)))
        log.info("Created the judge account")
    elif judge.role != "admin":
        judge.role = "admin"
    for persona in db.scalars(select(User).where(User.email.in_(SEED_PERSONA_EMAILS), User.password_hash != NO_LOGIN)):
        persona.password_hash = NO_LOGIN
    db.commit()
