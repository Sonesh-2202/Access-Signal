from sqlalchemy import func, select

from app.core.security import hash_password
from app.models import User
from app.services.accounts import NO_LOGIN, ensure_judge_account


def test_judge_account_is_created_once_and_can_sign_in(client, db):
    ensure_judge_account(db)
    ensure_judge_account(db)
    assert db.scalar(select(func.count()).select_from(User).where(User.email == "judge1@example.com")) == 1
    r = client.post("/api/auth/login", json={"email": "judge1@example.com", "password": "judge1234"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["role"] == "admin"


def test_old_seed_personas_can_no_longer_sign_in(client, db):
    db.add(User(email="priya.raman@example.org", display_name="Priya Raman", role="user",
                password_hash=hash_password("Signal-demo-2026")))
    db.commit()
    ensure_judge_account(db)
    persona = db.scalar(select(User).where(User.email == "priya.raman@example.org"))
    assert persona.password_hash == NO_LOGIN
    r = client.post("/api/auth/login", json={"email": "priya.raman@example.org", "password": "Signal-demo-2026"})
    assert r.status_code == 401
