"""Shared model calls for the AI assistants (report intake, trip briefing, staff message polish and the
planning assistant). Every reply is checked here before a caller uses it. Tiers are tried in the same
order as classification and route descriptions, and a tier that fails hands over to the next one."""

import json
import logging
import re

import httpx

from app.core.config import get_settings
from app.services.ai.providers import Provider, ProviderError, strip_reasoning
from app.services.ai.tiers import FAILED_MESSAGE, AIUnavailableError, available_tiers, redact

log = logging.getLogger("app.services.ai.assist")

NO_AI_MESSAGE = (
    "This assistant needs cloud AI. Ask the site operator to set one. The rest of the app works without it."
)


def parse_object(raw: str) -> dict:
    """The first JSON object in a model reply. Anything else raises ValueError."""
    raw = strip_reasoning(raw)
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        raise ValueError("no JSON object in the reply")
    obj = json.loads(match.group(0))
    if not isinstance(obj, dict):
        raise ValueError("reply is not a JSON object")
    return obj


def ask_json(messages: list[dict], schema: dict, max_tokens: int) -> tuple[dict, Provider]:
    """The first tier that returns a JSON object for `schema`. The caller validates the fields."""
    tiers = available_tiers()
    if not tiers:
        raise AIUnavailableError(NO_AI_MESSAGE)
    secrets = [getattr(p, "_api_key", None) for p in tiers]
    for p in tiers:
        try:
            raw = p.chat_json(messages, schema=schema, max_tokens=max_tokens, temperature=0.0)
        except (ProviderError, httpx.HTTPError) as e:
            log.warning("Assistant call via %s failed: %s", p.label, redact(str(e), secrets))
            continue
        try:
            return parse_object(raw), p
        except ValueError:
            log.warning("Assistant reply from %s was not a JSON object", p.label)
            continue
    raise AIUnavailableError(FAILED_MESSAGE)


def ask_text(messages: list[dict], max_tokens: int) -> tuple[str, Provider]:
    """The first tier that returns non-empty plain text."""
    s = get_settings()
    tiers = available_tiers()
    if not tiers:
        raise AIUnavailableError(NO_AI_MESSAGE)
    secrets = [getattr(p, "_api_key", None) for p in tiers]
    for p in tiers:
        try:
            text = p.chat_text(messages, max_tokens=max_tokens, temperature=s.text_ai_temperature)
        except (ProviderError, httpx.HTTPError) as e:
            log.warning("Assistant text via %s failed: %s", p.label, redact(str(e), secrets))
            continue
        if text.strip():
            return text.strip(), p
    raise AIUnavailableError(FAILED_MESSAGE)
