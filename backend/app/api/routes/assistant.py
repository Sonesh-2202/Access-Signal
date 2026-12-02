from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import current_user, text_ai_limit
from app.core.database import get_db
from app.models import User
from app.schemas import AssistantIn, AssistantOut
from app.services.ai.assistant import AssistantError, run_assistant
from app.services.ai.tiers import AIUnavailableError

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.post("/ask", response_model=AssistantOut)
def ask(body: AssistantIn, user: User = Depends(current_user), _limit: None = Depends(text_ai_limit),
        db: Session = Depends(get_db)) -> AssistantOut:
    """Answer a question about places, routes and the person's saved routes. The assistant runs read-only
    tools, at most four per question, and returns the steps it took. It changes nothing."""
    try:
        return run_assistant(db, user, body.question)
    except AIUnavailableError as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(e)) from None
    except AssistantError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(e)) from None
