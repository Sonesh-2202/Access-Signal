import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.ratelimit import SlidingWindowLimiter, client_key
from app.core.security import decode_access_token
from app.models import User

bearer = HTTPBearer(auto_error=False)

# Per-IP limits on every endpoint that calls a model. Text features (describing a route,
# translating a draft) have their own lower limit, so they can't use up the classifier's budget.
classify_limiter = SlidingWindowLimiter(get_settings().classify_rate_limit_per_minute)
text_ai_limiter = SlidingWindowLimiter(
    get_settings().text_ai_rate_limit_per_minute,
    detail=(f"AI limit reached: {get_settings().text_ai_rate_limit_per_minute} requests per minute. "
            "Wait a minute, then try again. The rest of AccessSignal still works."),
)


def classify_limit(request: Request) -> None:
    classify_limiter.check(client_key(request, "classify"))


def text_ai_limit(request: Request) -> None:
    text_ai_limiter.check(client_key(request, "text_ai"))


def _user_from_token(db: Session, creds: HTTPAuthorizationCredentials | None) -> User | None:
    if creds is None:
        return None
    try:
        payload = decode_access_token(creds.credentials)
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired. Sign in again.",
                            headers={"WWW-Authenticate": "Bearer"}) from None
    user = db.get(User, payload.get("sub"))
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account not found")
    return user


def optional_user(
    db: Session = Depends(get_db), creds: HTTPAuthorizationCredentials | None = Depends(bearer)
) -> User | None:
    return _user_from_token(db, creds)


def current_user(
    db: Session = Depends(get_db), creds: HTTPAuthorizationCredentials | None = Depends(bearer)
) -> User:
    user = _user_from_token(db, creds)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to continue",
                            headers={"WWW-Authenticate": "Bearer"})
    return user


def require_roles(*roles: str):
    def checker(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You don't have access to this area")
        return user

    return checker


manager_only = require_roles("infrastructure_manager", "admin")
