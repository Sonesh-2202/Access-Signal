"""Nebius Token Factory models the server can be set to use, with list prices.

Choose one with NEBIUS_MODEL in .env. The browser never picks a model, because every
call bills the server's Nebius credits.

Prices are USD per 1M tokens from Nebius's public catalog
(https://tokenfactory.nebius.com/api/public/models_info) as fetched while adding this
module. Re-check them before a release: Nebius can change prices.

Only models that returned a valid classification in the app's own call (400 output
tokens, JSON schema) are listed. Reasoning models such as Nemotron-3.5-Lightning and
GLM-5.3-Flash spent the whole budget on thinking and returned no answer, so they are
left out.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class NebiusModel:
    id: str
    tier: str  # "cheapest", "low-cost" or "flash"
    input_usd_per_m: float
    output_usd_per_m: float
    total_params_b: float  # total parameters, not active; mixture-of-experts models are larger than they run
    context_k: int

    @property
    def price_label(self) -> str:
        return f"${self.input_usd_per_m:g} in / ${self.output_usd_per_m:g} out per 1M tokens"


DEFAULT_MODEL = "Qwen/Qwen3-30B-A3B-Instruct-2507"

CATALOG: tuple[NebiusModel, ...] = (
    NebiusModel("Qwen/Qwen3-30B-A3B-Instruct-2507", "cheapest", 0.10, 0.30, 30.5, 262),
    NebiusModel("google/gemma-3-27b-it", "cheapest", 0.10, 0.30, 27, 110),
    NebiusModel("openai/gpt-oss-120b", "low-cost", 0.15, 0.60, 120, 131),
    NebiusModel("MiniMaxAI/MiniMax-M3.1-Flash", "flash", 0.15, 0.60, 428, 1049),
    NebiusModel("deepseek-ai/DeepSeek-V4.1-Flash-1017", "flash", 0.30, 1.20, 763, 1048),
)

_BY_ID = {m.id: m for m in CATALOG}


def lookup(model_id: str) -> NebiusModel | None:
    """The priced entry for `model_id`, or None for a model that is not in the catalog."""
    return _BY_ID.get(model_id)
