"""Cloud provider selection, the shared prompt/parse path, vision fallback, tier fall-through
to keyword rules. Every provider is exercised against a
local fake OpenAI-compatible server (tests/fake_openai.py); nothing leaves the machine."""

import logging

import pytest
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.services.ai.classifier import ProviderChain, build_chain, log_startup_status
from app.services.ai.providers import (
    ImageInput,
    NebiusProvider,
    ProviderError,
    parse_classification,
)
from tests.fake_openai import FakeOpenAI, has_image

KEY = "test-key-a1b2c3d4e5f6abcdef"
JPEG = ImageInput(b"\xff\xd8\xff\xe0" + b"\x00" * 64, "image/jpeg")


@pytest.fixture
def fake():
    server = FakeOpenAI().start()
    yield server
    server.stop()


@pytest.fixture
def fake2():
    server = FakeOpenAI().start()
    yield server
    server.stop()


# ------------------------------------------------------------------ settings and selection

def test_local_ai_settings_are_gone():
    # Any local-server provider name is rejected at startup, not silently ignored.
    with pytest.raises(ValidationError):
        Settings(ai_provider="local-server")
    assert not hasattr(Settings(), "ai_api_base")
    assert not hasattr(Settings(), "ai_model")
    assert not hasattr(Settings(), "local_ai")
    assert Settings().ai_provider == "cloud"


def test_chain_selection_by_ai_provider():
    names = lambda s: [p.name for p in build_chain(s).providers]  # noqa: E731
    assert names(Settings(ai_provider="none", nebius_api_key=KEY)) == []  # none means no cloud calls
    assert names(Settings(ai_provider="cloud")) == []  # no keys, keyword rules only
    assert names(Settings(ai_provider="cloud", nebius_api_key=KEY)) == ["nebius"]  # the default order
    # Nebius is the only cloud tier; other provider names are rejected at startup.
    with pytest.raises(ValidationError):
        Settings(ai_cloud_order="other,nebius")


def test_default_model_is_minimax():
    assert Settings(_env_file=None).nebius_model == "MiniMaxAI/MiniMax-M3.1-Flash"


def test_cloud_status_needs_no_network_and_hides_key():
    p = NebiusProvider("https://example.invalid/v1", "nebius-x", api_key=KEY)
    st = p.status()
    assert st["available"] is True and st["provider"] == "nebius"
    assert KEY not in repr(p) and KEY not in str(st)
    assert NebiusProvider("https://example.invalid/v1", "nebius-x").status()["available"] is False


def test_startup_log_names_the_missing_key(monkeypatch, caplog, fresh_chain):
    monkeypatch.setattr(get_settings(), "nebius_api_key", None)
    with caplog.at_level(logging.INFO, logger="app.services.ai"):
        log_startup_status()
    text = "\n".join(r.getMessage() for r in caplog.records)
    assert "NEBIUS_API_KEY" in text and "keyword rules" in text
    assert "local" not in text.lower()


# ------------------------------------------------------------------ shared prompt and parsing

def test_parse_strips_thinking_blocks():
    raw = ('<|channel>thought maybe {"category": "nope"} <channel|>'
           '{"category":"ramp","subcategory":"blocked_ramp","severity":0.8,"summary":"s",'
           '"detected_features":[],"confidence":0.7}')
    c = parse_classification(raw, source="nebius", model="nebius-x", used_images=False)
    assert (c.category, c.subcategory, c.source) == ("ramp", "blocked_ramp", "nebius")


def test_parse_reassigns_subcategory_to_its_real_parent():
    raw = '{"category":"sidewalk","subcategory":"blocked_ramp","severity":2,"summary":"","confidence":0.5}'
    c = parse_classification(raw, source="nebius", model="m", used_images=False)
    assert c.category == "ramp" and c.severity == 1.0


def test_every_cloud_provider_sends_the_same_prompt_and_schema(fake):
    bodies = []
    for p in (NebiusProvider(fake.base, "nebius-x", api_key=KEY),
              NebiusProvider(fake.base, "nebius-y", api_key=KEY, vision=True)):
        c = p.classify("Truck on the ramp", [])
        assert c.source == p.name and c.subcategory == "blocked_ramp"
        bodies.append(fake.chat_calls()[-1]["body"])
    systems = {b["messages"][0]["content"] for b in bodies}
    schemas = {b["response_format"]["json_schema"]["name"] for b in bodies}
    assert len(systems) == 1 and schemas == {"accessibility_classification"}
    # The prompt is city-neutral and carries the taxonomy-fit sentence.
    assert "in Manhattan" not in systems.pop()


# ------------------------------------------------------------------ cloud providers

def test_nebius_vision_sends_bearer_key_and_photos(fake):
    c = NebiusProvider(fake.base, "nebius-vl", api_key=KEY, vision=True).classify("Ramp", [JPEG])
    call = fake.chat_calls()[-1]
    assert call["auth"] == f"Bearer {KEY}"
    assert KEY not in call["path"]  # key never in the URL
    assert has_image(call["body"]) and c.images_reviewed and c.source == "nebius"


def test_vision_rejection_is_logged_once_then_text_only(fake, caplog):
    fake.reject_images = True
    p = NebiusProvider(fake.base, "nebius-x", api_key=KEY, vision=True)
    with caplog.at_level(logging.WARNING, logger="app.services.ai"):
        first = p.classify("Truck on the ramp", [JPEG])
        n_after_first = len(fake.chat_calls())
        second = p.classify("Truck on the ramp", [JPEG])
    assert first.images_reviewed is False and second.images_reviewed is False
    assert p.vision is False
    # First call: one photo attempt, one text attempt. Second call: straight to text.
    assert n_after_first == 2
    assert not any(has_image(c["body"]) for c in fake.chat_calls()[n_after_first:])
    lines = [r.getMessage() for r in caplog.records if "rejected image input" in r.getMessage()]
    assert len(lines) == 1 and "\n" not in lines[0]


def test_vision_accepted_marks_images_reviewed(fake):
    p = NebiusProvider(fake.base, "nebius-x", api_key=KEY, vision=True)
    c = p.classify("Look at this", [JPEG])
    assert c.images_reviewed is True and p.vision is True
    content = fake.chat_calls()[-1]["body"]["messages"][1]["content"]
    assert content[0]["type"] == "image_url" and content[-1]["type"] == "text"


def test_empty_answer_from_a_thinking_model_is_explained(fake):
    fake.reply = ""
    with pytest.raises(ProviderError, match="empty answer"):
        NebiusProvider(fake.base, "nebius-x", api_key=KEY).classify("Ramp blocked", [])


def test_schema_rejection_retries_without_schema(fake):
    fake.reject_schema = True
    c = NebiusProvider(fake.base, "nebius-x", api_key=KEY).classify("Ramp blocked", [])
    assert c.subcategory == "blocked_ramp"
    assert "response_format" not in fake.chat_calls()[-1]["body"]


def test_text_model_never_sends_photos(fake):
    chain = ProviderChain([NebiusProvider(fake.base, "MiniMaxAI/MiniMax-M3.1-Flash", api_key=KEY)])
    c = chain.classify("Ramp blocked by a truck", [JPEG])
    assert c.source == "nebius" and not has_image(fake.chat_calls()[-1]["body"])
    assert "text only" in (c.fallback_reason or "")


def test_bad_key_and_quota_stop_retrying(fake):
    p = NebiusProvider(fake.base, "n", api_key=KEY, vision=True)
    fake.status = 401
    with pytest.raises(ProviderError, match="rejected the API key"):
        p.classify("x", [JPEG])
    assert len(fake.chat_calls()) == 1
    fake.status = 429
    with pytest.raises(ProviderError, match="quota"):
        p.classify("x", [])


def test_chain_falls_through_tiers_and_says_why(fake, fake2):
    fake.status = 429
    # Two Nebius tiers (for example two models): the second answers when the first is over quota.
    chain = ProviderChain([NebiusProvider(fake.base, "first", api_key=KEY), NebiusProvider(fake2.base, "second", api_key=KEY)])
    c = chain.classify("Ramp blocked", [])
    assert c.source == "nebius" and c.model == "second" and "Nebius quota" in c.fallback_reason
    fake2.status = 500
    c = chain.classify("Delivery truck parked on the ramp", [])
    assert c.source == "heuristic" and c.category == "ramp"
    assert c.fallback_reason.count("Nebius") >= 2


def test_keyword_rules_are_labelled_heuristic_when_no_cloud_tier_answers(fake):
    fake.status = 500
    chain = ProviderChain([NebiusProvider(fake.base, "n", api_key=KEY)])
    c = chain.classify("Ramp blocked by a delivery truck", [])
    assert c.source == "heuristic" and c.model is None


def test_fallback_disabled_raises_when_every_tier_fails(fake):
    fake.status = 500
    chain = ProviderChain([NebiusProvider(fake.base, "n", api_key=KEY)], fallback_enabled=False)
    with pytest.raises(RuntimeError):
        chain.classify("x", [])
    # AI_PROVIDER=none: keyword rules are the chosen tier, not a fallback.
    assert ProviderChain([], fallback_enabled=False).classify("ramp blocked", []).source == "heuristic"


# ------------------------------------------------------------------ API: status, limits

def test_ai_status_lists_tiers_and_text_features(client, fresh_chain):
    body = client.get("/api/meta/ai-status").json()
    assert body["available"] is False and body["provider"] == "heuristic"
    assert [t["provider"] for t in body["tiers"]] == ["heuristic"]
    assert body["text_ai"]["available"] is False and body["text_ai"]["tier"] is None
    assert body["text_ai"]["rate_limit_per_minute"] == get_settings().text_ai_rate_limit_per_minute


def test_ai_status_reports_text_tier_when_a_key_is_set(client, monkeypatch, fresh_chain):
    monkeypatch.setattr(get_settings(), "nebius_api_key", KEY)
    from app.services.ai.classifier import reset_chain

    reset_chain()
    body = client.get("/api/meta/ai-status").json()
    assert body["available"] is True and body["provider"] == "nebius"
    assert body["text_ai"]["available"] is True and body["text_ai"]["tier"] == "nebius"
    assert KEY not in str(body)


def test_classify_body_size_capped(client, user_headers):
    r = client.post("/api/reports/classify", content=b'{"description": "' + b"a" * 20_000 + b'"}',
                    headers={**user_headers, "Content-Type": "application/json"})
    assert r.status_code == 413


# ------------------------------------------------------------------ drafting rules
def test_no_written_description_skips_the_model(fake):
    # The text model cannot read photos, so a photo-only report must not be sent to it.
    chain = ProviderChain([NebiusProvider(fake.base, "MiniMaxAI/MiniMax-M3.1-Flash", api_key=KEY)])
    c = chain.classify("   ", [JPEG])
    assert fake.chat_calls() == []
    assert (c.category, c.subcategory, c.confidence, c.source) == ("other", "other", 0.0, "heuristic")
    assert "photos" in (c.fallback_reason or "")


def test_only_flash_models_are_used(monkeypatch):
    from app.services.ai import nebius_models
    assert Settings(_env_file=None).nebius_model == nebius_models.DEFAULT_MODEL == "MiniMaxAI/MiniMax-M3.1-Flash"
    assert Settings(_env_file=None, nebius_model="deepseek-ai/DeepSeek-V4.1-Flash-1017").nebius_model == "deepseek-ai/DeepSeek-V4.1-Flash-1017"
    assert Settings(_env_file=None, nebius_model="Qwen/Qwen3-30B-A3B-Instruct-2507").nebius_model == "MiniMaxAI/MiniMax-M3.1-Flash"
    assert Settings(_env_file=None, nebius_model="openai/gpt-oss-120b").nebius_model == "MiniMaxAI/MiniMax-M3.1-Flash"
