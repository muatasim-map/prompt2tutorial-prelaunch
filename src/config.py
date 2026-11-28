"""Central provider / model configuration for Prompt2Learn.ai.

This module is the single source of truth for:

* which LLM provider (``gemini`` / ``claude`` / ``openai``) to use, and
* which concrete model IDs handle each *role* in the pipeline
  (script generation, Manim animation code, repair, and fallback).

Model IDs are intentionally **not** hard-coded across the codebase. They are
read from environment variables with safe defaults so operators can swap in real
model names (for example the exact Gemini 3.6 Flash identifier) without code
changes.

No secrets are stored or logged here; API keys are only read from the
environment on demand.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from typing import Optional, Sequence

# Shared user-input contract. The frontend mirrors this value, while the API
# remains the authoritative boundary for clients that do not use the UI.
MAX_TOPIC_CHARS = 2000

# --------------------------------------------------------------------------- #
# Environment helpers
# --------------------------------------------------------------------------- #


def _env(name: str, default: str) -> str:
    """Return a stripped env var value or default if unset."""
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip()


def _env_float(name: str, default: float) -> float:
    try:
        return float(_env(name, str(default)))
    except (TypeError, ValueError):
        return default


def _env_int(name: str, default: int) -> int:
    try:
        return int(float(_env(name, str(default))))
    except (TypeError, ValueError):
        return default


def _env_bool(name: str, default: bool) -> bool:
    return _env(name, "true" if default else "false").lower() in ("1", "true", "yes", "on")


# --------------------------------------------------------------------------- #
# Gemini role defaults
# --------------------------------------------------------------------------- #

# NOTE: these are *placeholder* defaults matching the model names referenced in
# the existing UI. Override them via environment variables with the exact model
# IDs your Google account has access to.
DEFAULT_GEMINI_SCRIPT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_ANIMATION_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_REPAIR_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite"
# Visual-direction (storyboard) pass uses the strongest model; defaults to the
# animation model unless GEMINI_STORYBOARD_MODEL overrides it.
DEFAULT_GEMINI_STORYBOARD_MODEL = ""  # empty -> falls back to animation model

# Hybrid Mode is a deliberate two-model policy, not a fuzzy "auto" alias.
# Flash-Lite handles latency-sensitive work while 3.6 Flash owns visual
# direction, complex scene generation, and every repair/escalation path.
HYBRID_UI_VALUE = "hybrid"
HYBRID_FAST_MODEL = "gemini-3.5-flash-lite"
HYBRID_VISUAL_MODEL = "gemini-3.6-flash"

# DeepGem is a cross-provider strategy: Gemini plans the visual storyboard,
# while DeepSeek handles scene code at a dimension-aware quality tier. The
# defaults use the project's existing canonical DeepSeek IDs; operators can
# point them at exact provider aliases without changing the UI contract.
DEEPGEM_UI_VALUE = "deepgem"
DEEPGEM_STORYBOARD_MODEL = "gemini-3.5-flash-lite"
DEEPGEM_2D_MODEL = "deepseek-flash"
DEEPGEM_SPATIAL_MODEL = "deepseek-flash"
DEEPGEM_2D_EFFORT = "high"
DEEPGEM_SPATIAL_EFFORT = "high"

OPENAI_CHOICES = {
    "terra-low": ("openai/gpt-6.1-terra", "low"),
    "terra-medium": ("openai/gpt-6.1-terra", "medium"),
    "sol-low": ("openai/gpt-6.2-sol", "low"),
    "luna-high": ("openai/gpt-6-luna", "high"),
    "terragem": ("openai/gpt-6.1-terra", "low"),
    "solgem": ("openai/gpt-6.2-sol", "low"),
}

# Planner/coder splits on one provider. Name = planner first, coder second.
# The planner writes the script and storyboard; the coder writes AND repairs
# scene code (repair stays with the author so the 2x2 comparison with the
# single-model routes is clean). Low effort everywhere to keep cost down.
OPENAI_SPLIT_CHOICES = {
    "solterra": {"planner": "openai/gpt-6.2-sol", "coder": "openai/gpt-6.1-terra",
                 "effort": "low", "label": "SolTerra"},
    "terrasol": {"planner": "openai/gpt-6.1-terra", "coder": "openai/gpt-6.2-sol",
                 "effort": "low", "label": "TerraSol"},
}

# GemTerra: one Gemini Flash-Lite service plans (script, storyboard) and writes
# the simple scenes; Terra low writes and repairs every object-heavy scene and
# takes over any Gemini scene that fails once. Both tiers run the scene tool
# loop; Gemini gets a shorter round budget before handing over.
GEMTERRA_UI_VALUE = "gemterra"
GEMTERRA_PLANNER_MODEL = "gemini-3.5-flash-lite"
GEMTERRA_CODER_MODEL = "openai/gpt-6.1-terra"
GEMTERRA_EFFORT = "low"
GEMTERRA_FAST_TOOL_ROUNDS = 3
_GEMTERRA_STRUCTURED_RE = re.compile(
    r"formula|equation|graph|plot|axes|axis|number ?line|coordinate|mathtex|chart",
    re.IGNORECASE,
)

DEFAULT_CLAUDE_MODEL = "claude-sonnet-4-5"
DEFAULT_OPENAI_MODEL = "gpt-4.1"

# Maps the UI ``llm_provider`` dropdown values to a concrete Gemini *script*
# model. The animation/repair/fallback roles still come from env so a UI choice
# never silently downgrades the high-quality animation model.
UI_GEMINI_SCRIPT_MODELS = {
    "gemini-lite": DEFAULT_GEMINI_SCRIPT_MODEL,
    "gemini-3.5-flash-lite": "gemini-3.5-flash-lite",
    "gemini-flash": "gemini-3.5-flash",
    "gemini-3.6-flash": "gemini-3.6-flash",
    "gemini-pro": "gemini-3.1-pro",
}

GEMINI_UI_VALUES = set(UI_GEMINI_SCRIPT_MODELS)

# Rate pricing table ($ USD per 1M tokens / 1k characters)
MODEL_PRICING_RATES = {
    # Gemini models (per 1,000,000 tokens)
    "gemini-3.5-flash-lite": {"input_per_1m": 0.075, "output_per_1m": 0.30},
    "gemini-3.5-flash": {"input_per_1m": 0.15, "output_per_1m": 0.60},
    "gemini-3.6-flash": {"input_per_1m": 0.15, "output_per_1m": 0.60},
    "gemini-3.1-flash": {"input_per_1m": 0.15, "output_per_1m": 0.60},
    "gemini-3.1-pro": {"input_per_1m": 1.25, "output_per_1m": 5.00},
    "gemini-1.5-pro": {"input_per_1m": 1.25, "output_per_1m": 5.00},
    "gemini-2.0-flash": {"input_per_1m": 0.10, "output_per_1m": 0.40},
    # OpenAI models
    "gpt-4.1": {"input_per_1m": 2.50, "output_per_1m": 10.00},
    "gpt-4o": {"input_per_1m": 2.50, "output_per_1m": 10.00},
    "gpt-4o-mini": {"input_per_1m": 0.15, "output_per_1m": 0.60},
    # Standard API rates (OpenAI pricing page, checked 2026-11-28). Reasoning
    # tokens bill as output. Batch/background tiers are cheaper but not used.
    "gpt-6-luna": {"input_per_1m": 0.10, "output_per_1m": 0.50},
    "gpt-6.1-terra": {"input_per_1m": 1.00, "output_per_1m": 5.00},
    "gpt-6.2-sol": {"input_per_1m": 2.00, "output_per_1m": 10.00},
    # DeepSeek models
    "deepseek-v4": {"input_per_1m": 0.14, "output_per_1m": 0.28},
    "deepseek/deepseek-chat": {"input_per_1m": 0.14, "output_per_1m": 0.28},
    "deepseek-chat": {"input_per_1m": 0.14, "output_per_1m": 0.28},
    "deepseek-v4-max": {"input_per_1m": 0.55, "output_per_1m": 2.19},
    "deepseek-v4-high": {"input_per_1m": 0.14, "output_per_1m": 0.28},
    "deepseek/deepseek-r1": {"input_per_1m": 0.55, "output_per_1m": 2.19},
    "deepseek-reasoner": {"input_per_1m": 0.55, "output_per_1m": 2.19},
    # Claude models
    "claude-sonnet-4-5": {"input_per_1m": 3.00, "output_per_1m": 15.00},
    "claude-3-5-sonnet": {"input_per_1m": 3.00, "output_per_1m": 15.00},
    # TTS providers (per 1,000 characters)
    "openai-tts": {"per_1k_chars": 0.015},
    "edge-tts": {"per_1k_chars": 0.000},
}


def pricing_for_model(model_name: str) -> Optional[dict]:
    """Return per-1M rates for a model, or None when the price is unknown.

    Accepts routing-style IDs ("openai/gpt-6.2-sol"). Unknown models are NOT
    priced at some other model's rate: that silently made Terra/Sol look free.
    """
    name = (model_name or "").strip()
    return (MODEL_PRICING_RATES.get(name)
            or MODEL_PRICING_RATES.get(name.split("/", 1)[-1]))


def calculate_llm_cost_or_none(model_name: str, input_tokens: int, output_tokens: int) -> Optional[float]:
    """Estimated USD cost, or None when the model has no known price."""
    rates = pricing_for_model(model_name)
    if rates is None:
        return None
    input_cost = (input_tokens / 1_000_000) * rates.get("input_per_1m", 0.0)
    output_cost = (output_tokens / 1_000_000) * rates.get("output_per_1m", 0.0)
    return round(input_cost + output_cost, 6)


def calculate_llm_cost(model_name: str, input_tokens: int, output_tokens: int) -> float:
    """Estimated USD cost; unknown models fall back to Flash-Lite rates.

    Kept for callers that need a number. Prefer ``calculate_llm_cost_or_none``
    where an unknown price must be reported as unknown.
    """
    cost = calculate_llm_cost_or_none(model_name, input_tokens, output_tokens)
    if cost is not None:
        return cost
    return calculate_llm_cost_or_none("gemini-3.5-flash-lite", input_tokens, output_tokens)


def calculate_tts_cost(provider_name: str, char_count: int) -> float:
    """Calculate estimated USD cost for TTS audio generation."""
    rates = MODEL_PRICING_RATES.get(provider_name, {"per_1k_chars": 0.0})
    return round((char_count / 1_000) * rates.get("per_1k_chars", 0.0), 6)


@dataclass(frozen=True)
class ModelRoles:
    """Concrete model IDs for each pipeline role for a single provider.

    ``storyboard`` defaults to the empty string so existing constructors keep
    working; :meth:`for_role` falls back to the animation model when unset, i.e.
    the strongest configured model drives the visual-direction pass.
    """

    provider: str
    script: str
    animation: str
    repair: str
    fallback: Optional[str]
    storyboard: str = ""
    script_effort: str = ""
    storyboard_effort: str = ""
    animation_effort: str = ""
    repair_effort: str = ""

    def for_role(self, role: str) -> str:
        """Return the model ID for ``role`` (script/animation/repair/storyboard)."""
        if role == "storyboard":
            return self.storyboard or self.animation
        return {
            "script": self.script,
            "animation": self.animation,
            "repair": self.repair,
        }.get(role, self.script)

    def effort_for(self, role: str) -> str:
        """Return a provider reasoning effort when the selected API supports it."""
        if role == "storyboard":
            return self.storyboard_effort or self.animation_effort
        return {
            "script": self.script_effort,
            "animation": self.animation_effort,
            "repair": self.repair_effort,
        }.get(role, self.script_effort)


@dataclass(frozen=True)
class HybridSceneRoute:
    """One explainable scene-level decision made by Hybrid Mode."""

    tier: str
    model: str
    reason: str
    score: int
    reasoning_effort: str = ""


_HYBRID_REASONING_DOMAINS = {
    "linear_algebra",
    "calculus",
    "mechanics",
    "waves",
    "electricity",
    "magnetism",
    "optics",
    "thermal",
    "quantum_nuclear",
    "astrophysics",
}
_HYBRID_CAMERA_MOTION_TERMS = {
    "zoom", "pan", "orbit", "track", "follow", "dolly", "push in",
    "pull back", "camera move", "camera movement",
}


def _hybrid_models() -> tuple[str, str]:
    """Return operator-overridable fast and visual model IDs."""
    return (
        _env("GEMINI_HYBRID_FAST_MODEL", HYBRID_FAST_MODEL),
        _env("GEMINI_HYBRID_VISUAL_MODEL", HYBRID_VISUAL_MODEL),
    )


def _deepgem_models() -> tuple[str, str, str]:
    """Return storyboard, 2D, and spatial model IDs for DeepGem."""
    return (
        _env("DEEPGEM_STORYBOARD_MODEL", DEEPGEM_STORYBOARD_MODEL),
        DEEPGEM_2D_MODEL,
        DEEPGEM_SPATIAL_MODEL,
    )


def _hybrid_scene_score(entry: Optional[dict]) -> tuple[int, list[str]]:
    """Score visual/reasoning complexity from bounded storyboard metadata.

    The router deliberately avoids another LLM call: paying a model to decide
    which model to call would add latency and make routing non-deterministic.
    """
    data = entry or {}
    score = 0
    reasons: list[str] = []

    dimension = str(data.get("dimension") or "2d").strip().lower()
    if dimension == "3d":
        score += 4
        reasons.append("3D scene")
    elif dimension == "2.5d":
        score += 3
        reasons.append("2.5D depth")

    if str(data.get("scene_kind") or "explanation").lower() == "worked_problem":
        score += 3
        reasons.append("worked problem")

    secondary = data.get("secondary_domain_tags") or []
    if isinstance(secondary, (tuple, list)) and len(secondary) >= 2:
        score += 2
        reasons.append("multi-domain reasoning")

    primary = str(data.get("primary_domain_tag") or "general").lower()
    if primary in _HYBRID_REASONING_DOMAINS:
        score += 1
        reasons.append(f"{primary.replace('_', ' ')} reasoning")

    camera_plan = str(data.get("camera_plan") or "").strip().lower()
    if camera_plan and any(term in camera_plan for term in _HYBRID_CAMERA_MOTION_TERMS):
        score += 3
        reasons.append("camera movement")

    beats = data.get("visual_beats") or []
    if isinstance(beats, (tuple, list)) and len(beats) >= 4:
        score += 2
        reasons.append("multi-beat animation")

    objects = data.get("primary_objects") or []
    if isinstance(objects, (tuple, list)) and len(objects) >= 6:
        score += 1
        reasons.append("dense composition")

    return score, reasons


def _hybrid_models_for_selection(selection: Optional[ModelSelection] = None) -> tuple[str, str, str]:
    if selection and selection.ui_value == DEEPGEM_UI_VALUE:
        _storyboard_model, two_d_model, spatial_model = _deepgem_models()
        return "deepseek", two_d_model, spatial_model
    if selection and selection.ui_value in ("deephybrid-pro", "deep-hybrid-pro", "deephybrid"):
        return "deepseek", "deepseek-flash", "deepseek-flash"
    fast_model, visual_model = _hybrid_models()
    return "gemini", fast_model, visual_model


def route_hybrid_scenes(
    storyboard_entries: Sequence[Optional[dict]],
    selection: Optional[ModelSelection] = None,
) -> list[HybridSceneRoute]:
    """Route scenes to Fast or Visual model with one visual anchor."""
    if selection and selection.ui_value == GEMTERRA_UI_VALUE:
        return route_gemterra_scenes(storyboard_entries)
    provider, fast_model, visual_model = _hybrid_models_for_selection(selection)
    if selection and selection.ui_value == DEEPGEM_UI_VALUE:
        _storyboard_model, two_d_model, spatial_model = _deepgem_models()
        routes = []
        for entry in storyboard_entries:
            dimension = str((entry or {}).get("dimension") or "2d").strip().lower()
            if dimension in {"2.5d", "3d"}:
                routes.append(HybridSceneRoute(
                    tier="visual", model=spatial_model,
                    reason=f"{dimension.upper()} depth requires DeepSeek spatial tier",
                    score=3 if dimension == "2.5d" else 4,
                    reasoning_effort=DEEPGEM_SPATIAL_EFFORT,
                ))
            else:
                routes.append(HybridSceneRoute(
                    tier="fast", model=two_d_model,
                    reason="2D scene uses DeepSeek V4.1 Flash 1017 with high reasoning",
                    score=0,
                    reasoning_effort=DEEPGEM_2D_EFFORT,
                ))
        return routes

    scored = [_hybrid_scene_score(entry) for entry in storyboard_entries]
    routes = [
        HybridSceneRoute(
            tier="visual" if score >= 3 else "fast",
            model=visual_model if score >= 3 else fast_model,
            reason=", ".join(reasons) if score >= 3 else "simple 2D scene",
            score=score,
        )
        for score, reasons in scored
    ]

    if routes and not any(route.tier == "visual" for route in routes):
        midpoint = (len(routes) - 1) / 2
        anchor = max(
            range(len(routes)),
            key=lambda index: (scored[index][0], -abs(index - midpoint)),
        )
        routes[anchor] = HybridSceneRoute(
            tier="visual",
            model=visual_model,
            reason="visual anchor for the lesson",
            score=scored[anchor][0],
        )

    return routes


def gemterra_planner_model() -> str:
    return _env("GEMTERRA_PLANNER_MODEL", GEMTERRA_PLANNER_MODEL)


def gemterra_coder_model() -> str:
    return _env("GEMTERRA_CODER_MODEL", GEMTERRA_CODER_MODEL)


def gemterra_scene_is_heavy(entry: Optional[dict]) -> tuple[bool, str]:
    """Decide Terra (heavy) vs Gemini (light) for one storyboard scene.

    Gemini's ``visual_complexity`` tag can only say a scene is simple; fixed
    rules overrule it. A missing or unclear tag is heavy, so a wrong call can
    only send a scene to the stronger model.
    """
    data = entry or {}
    tag = str(data.get("visual_complexity") or "").strip().lower()
    if tag != "low":
        return True, f"complexity tag '{tag or 'missing'}'"
    dimension = str(data.get("dimension") or "2d").strip().lower()
    if dimension in {"2.5d", "3d"}:
        return True, f"{dimension.upper()} depth"
    must_show = data.get("must_show") or []
    if isinstance(must_show, (list, tuple)) and len(must_show) >= 3:
        return True, f"{len(must_show)} must-show objects"
    text_parts = [str(data.get(k) or "") for k in ("visual_metaphor", "composition", "primary_motion")]
    objects = data.get("primary_objects") or []
    if isinstance(objects, (list, tuple)):
        text_parts.extend(str(o) for o in objects)
    if isinstance(must_show, (list, tuple)):
        text_parts.extend(str(o) for o in must_show)
    match = _GEMTERRA_STRUCTURED_RE.search(" ".join(text_parts))
    if match:
        return True, f"structured object ({match.group(0).lower()})"
    return False, "text-light scene"


def route_gemterra_scenes(storyboard_entries: Sequence[Optional[dict]]) -> list[HybridSceneRoute]:
    planner, coder = gemterra_planner_model(), gemterra_coder_model()
    routes = []
    for entry in storyboard_entries:
        heavy, reason = gemterra_scene_is_heavy(entry)
        routes.append(HybridSceneRoute(
            tier="visual" if heavy else "fast",
            model=coder if heavy else planner,
            reason=reason,
            score=1 if heavy else 0,
            reasoning_effort=GEMTERRA_EFFORT if heavy else "",
        ))
    return routes


def hybrid_scene_roles(route: HybridSceneRoute, selection: Optional[ModelSelection] = None) -> ModelRoles:
    """Build roles for one routed scene without weakening repair quality."""
    if selection and selection.ui_value == GEMTERRA_UI_VALUE:
        if route.tier == "visual":
            coder = gemterra_coder_model()
            return ModelRoles(provider="openai", script=coder, storyboard=coder, animation=coder,
                              repair=coder, fallback=None, script_effort=GEMTERRA_EFFORT,
                              storyboard_effort=GEMTERRA_EFFORT, animation_effort=GEMTERRA_EFFORT,
                              repair_effort=GEMTERRA_EFFORT)
        planner = gemterra_planner_model()
        return ModelRoles(provider="gemini", script=planner, storyboard=planner,
                          animation=planner, repair=planner, fallback=None)
    provider, fast_model, visual_model = _hybrid_models_for_selection(selection)
    if route.tier == "visual":
        deepgem_effort = DEEPGEM_SPATIAL_EFFORT if selection and selection.ui_value == DEEPGEM_UI_VALUE else ""
        return ModelRoles(
            provider=provider,
            script=fast_model,
            storyboard=visual_model,
            animation=visual_model,
            repair=visual_model,
            fallback=fast_model,
            script_effort=deepgem_effort,
            animation_effort=deepgem_effort,
            repair_effort=deepgem_effort,
        )
    deepgem_effort = DEEPGEM_2D_EFFORT if selection and selection.ui_value == DEEPGEM_UI_VALUE else ""
    return ModelRoles(
        provider=provider,
        script=fast_model,
        storyboard=visual_model,
        animation=fast_model,
        repair=visual_model,
        fallback=visual_model,
        script_effort=deepgem_effort,
        animation_effort=deepgem_effort,
        repair_effort=deepgem_effort,
    )


def deepgem_storyboard_roles() -> ModelRoles:
    """Build the Gemini-only role set used for DeepGem storyboard planning."""
    storyboard_model, _two_d_model, _spatial_model = _deepgem_models()
    return ModelRoles(
        provider="gemini",
        script=storyboard_model,
        animation=storyboard_model,
        repair=storyboard_model,
        fallback=None,
        storyboard=storyboard_model,
    )


@dataclass(frozen=True)
class RetryPolicy:
    """Bounded retry + cooldown + concurrency policy for Gemini."""

    attempts: int = 4
    initial_delay: float = 1.0
    max_delay: float = 30.0
    exp_base: float = 2.0
    jitter: float = 1.0
    cooldown_threshold: int = 2  # consecutive 429s before a model is cooled down
    cooldown_seconds: float = 60.0
    max_concurrency: int = 2
    fallback_enabled: bool = True
    # Per-HTTP-call timeout (ms). Without this, google-genai has NO deadline of
    # its own: a hung socket blocks generate_content() until the OS's own TCP
    # retransmission ceiling gives up (observed: ~60 minutes on Windows). This
    # is the deadline that makes our own bounded retry/backoff logic actually
    # reachable — retries can't run while the call itself never returns.
    http_timeout_ms: int = 120_000


def get_retry_policy() -> RetryPolicy:
    """Build the Gemini retry/cooldown/concurrency policy from the environment."""
    return RetryPolicy(
        attempts=max(1, _env_int("GEMINI_RETRY_ATTEMPTS", 4)),
        initial_delay=_env_float("GEMINI_RETRY_INITIAL_DELAY", 1.0),
        max_delay=_env_float("GEMINI_RETRY_MAX_DELAY", 30.0),
        exp_base=_env_float("GEMINI_RETRY_EXP_BASE", 2.0),
        jitter=_env_float("GEMINI_RETRY_JITTER", 1.0),
        cooldown_threshold=max(1, _env_int("GEMINI_COOLDOWN_THRESHOLD", 2)),
        cooldown_seconds=_env_float("GEMINI_COOLDOWN_SECONDS", 60.0),
        max_concurrency=max(1, _env_int("GEMINI_MAX_CONCURRENCY", 2)),
        fallback_enabled=_env_bool("LLM_FALLBACK_ENABLED", True),
        http_timeout_ms=max(5_000, _env_int("GEMINI_HTTP_TIMEOUT_MS", 120_000)),
    )


def _gemini_roles(script_override: Optional[str] = None) -> ModelRoles:
    chosen_script = script_override or _env("GEMINI_SCRIPT_MODEL", DEFAULT_GEMINI_SCRIPT_MODEL)

    if script_override:
        # EXPLICIT UI SELECTION — the selected model is authoritative for EVERY
        # role and environment variables must NOT override it. This is what makes
        # "select Gemini 3.6 Flash" mean 3.6 Flash for script, storyboard, Manim
        # generation and repair alike. Fallback is disabled (strict by default).
        return ModelRoles(
            provider="gemini",
            script=chosen_script,
            animation=chosen_script,
            repair=chosen_script,
            fallback=None,
            storyboard=chosen_script,
        )

    # No explicit selection: env-driven defaults (fallback permitted).
    return ModelRoles(
        provider="gemini",
        script=chosen_script,
        animation=_env("GEMINI_ANIMATION_MODEL", DEFAULT_GEMINI_ANIMATION_MODEL),
        repair=_env("GEMINI_REPAIR_MODEL", DEFAULT_GEMINI_REPAIR_MODEL),
        fallback=_env("GEMINI_FALLBACK_MODEL", DEFAULT_GEMINI_FALLBACK_MODEL) or None,
        storyboard=_env("GEMINI_STORYBOARD_MODEL", DEFAULT_GEMINI_STORYBOARD_MODEL),
    )


def _hybrid_roles() -> ModelRoles:
    """Resolve the stable pipeline-level contract for Hybrid Mode."""
    fast_model, visual_model = _hybrid_models()
    return ModelRoles(
        provider="gemini",
        script=fast_model,
        storyboard=visual_model,
        animation=visual_model,
        repair=visual_model,
        fallback=fast_model,
    )


def _single_model_roles(provider: str, model: str) -> ModelRoles:
    """Claude/OpenAI use one model for every role (no in-provider fallback)."""
    return ModelRoles(
        provider=provider,
        script=model,
        animation=model,
        repair=model,
        fallback=None,
        storyboard=model,
    )


def gemini_api_key() -> Optional[str]:
    return os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")


def claude_api_key() -> Optional[str]:
    return os.getenv("CLAUDE_API_KEY") or os.getenv("ANTHROPIC_API_KEY")


def openai_api_key() -> Optional[str]:
    return os.getenv("OPENAI_API_KEY")


def openai_base_url() -> Optional[str]:
    return os.getenv("OPENAI_BASE_URL")


def deepseek_api_key() -> Optional[str]:
    return os.getenv("DEEPSEEK_API_KEY") or os.getenv("OPENAI_API_KEY")


def deepseek_base_url() -> Optional[str]:
    return os.getenv("DEEPSEEK_BASE_URL") or os.getenv("OPENAI_BASE_URL") or "https://ai-gateway.vercel.sh/v1"


class ProviderUnavailableError(RuntimeError):
    """Raised when no API key is available for any usable provider."""


_PLACEHOLDER_MODELS = {
    "placeholder", "your-model-here", "your_model_here", "<your-model>",
    "todo", "none", "null", "invalid", "change_me", "your-api-key",
}


def validate_animation_model(roles: ModelRoles) -> None:
    """Validate that the configured animation model is non-empty and not a placeholder.

    Raises:
        ProviderUnavailableError: if the animation model is empty, placeholder, or unsupported.
    """
    model = (roles.animation or "").strip().lower()
    if not model or model in _PLACEHOLDER_MODELS or any(p in model for p in ("your-model", "placeholder")):
        raise ProviderUnavailableError(
            f"Configured animation model '{roles.animation}' is empty, placeholder, or unsupported. "
            "Please set a valid GEMINI_ANIMATION_MODEL in environment."
        )


def resolve_model_roles(provider_preference: str = "auto") -> ModelRoles:
    """Resolve the UI ``provider_preference`` to concrete per-role model IDs.

    Selection rules:

    * ``hybrid`` uses Flash-Lite for script/fast scenes and Gemini 3.6 Flash for
      storyboard direction, complex scenes, and repairs.
    * ``deepgem`` uses Gemini 3.5 Flash-Lite for storyboard direction and DeepSeek
      V4 Flash with high/max reasoning for 2D and spatial scene generation.
    * A specific Gemini UI value (e.g. ``gemini-3.6-flash``) is authoritative
      for every role and keeps strict single-model behavior.
    * ``claude`` / ``openai`` route to their configured single model.
    * ``auto`` prefers Gemini, then Claude, then OpenAI, based on which API keys
      are present.

    Raises:
        ProviderUnavailableError: if the requested provider has no API key and,
            for ``auto``, no provider has a key.
    """
    pref = (provider_preference or "auto").strip().lower()

    if pref == HYBRID_UI_VALUE:
        if not gemini_api_key():
            raise ProviderUnavailableError(
                "Hybrid Mode selected but GEMINI_API_KEY/GOOGLE_API_KEY is not configured."
            )
        roles = _hybrid_roles()
    elif pref in ("deephybrid-pro", "deep-hybrid-pro", "deephybrid"):
        if not deepseek_api_key():
            raise ProviderUnavailableError(
                "Deephybrid-pro selected but DEEPSEEK_API_KEY or OPENAI_API_KEY is not configured."
            )
        model = "deepseek-flash"
        roles = ModelRoles(provider="deepseek", script=model, storyboard=model,
                           animation=model, repair=model, fallback=None,
                           script_effort="high", storyboard_effort="high",
                           animation_effort="high", repair_effort="high")
    elif pref == DEEPGEM_UI_VALUE:
        if not gemini_api_key():
            raise ProviderUnavailableError(
                "DeepGem selected but GEMINI_API_KEY/GOOGLE_API_KEY is not configured."
            )
        if not deepseek_api_key():
            raise ProviderUnavailableError(
                "DeepGem selected but DEEPSEEK_API_KEY or OPENAI_API_KEY is not configured."
            )
        storyboard_model, two_d_model, spatial_model = _deepgem_models()
        roles = ModelRoles(
            provider="deepseek",
            script=two_d_model,
            animation=two_d_model,
            repair=spatial_model,
            fallback=two_d_model,
            storyboard=storyboard_model,
            # Keep lesson-script latency low; reasoning effort is reserved for
            # storyboard-directed scene code and its repairs.
            script_effort="high",
            animation_effort=DEEPGEM_2D_EFFORT,
            repair_effort=DEEPGEM_SPATIAL_EFFORT,
        )
    elif pref == GEMTERRA_UI_VALUE:
        if not gemini_api_key():
            raise ProviderUnavailableError(
                "GemTerra selected but GEMINI_API_KEY/GOOGLE_API_KEY is not configured."
            )
        if not openai_api_key():
            raise ProviderUnavailableError("GemTerra selected but OPENAI_API_KEY is not configured.")
        # The main service is the Gemini planner; the Terra tier is built per
        # scene by ``hybrid_scene_roles``.
        planner = gemterra_planner_model()
        roles = ModelRoles(provider="gemini", script=planner, storyboard=planner,
                           animation=planner, repair=planner, fallback=None)
    elif pref in GEMINI_UI_VALUES:
        if not gemini_api_key():
            raise ProviderUnavailableError(
                "Gemini selected but GEMINI_API_KEY/GOOGLE_API_KEY is not configured."
            )
        roles = _gemini_roles(script_override=UI_GEMINI_SCRIPT_MODELS[pref])
    elif pref == "claude":
        if not claude_api_key():
            raise ProviderUnavailableError(
                "Claude selected but CLAUDE_API_KEY is not configured."
            )
        roles = _single_model_roles("claude", _env("CLAUDE_MODEL", DEFAULT_CLAUDE_MODEL))
    elif pref in OPENAI_CHOICES:
        if not openai_api_key():
            raise ProviderUnavailableError("OpenAI selected but OPENAI_API_KEY is not configured.")
        if pref in ("terragem", "solgem") and not gemini_api_key():
            raise ProviderUnavailableError("Hybrid selected but GEMINI_API_KEY is not configured.")
        model, effort = OPENAI_CHOICES[pref]
        roles = ModelRoles(provider="openai", script=model, storyboard=model,
                           animation=model, repair=model, fallback=None,
                           script_effort=effort, storyboard_effort=effort,
                           animation_effort=effort, repair_effort=effort)
    elif pref in OPENAI_SPLIT_CHOICES:
        if not openai_api_key():
            raise ProviderUnavailableError("OpenAI selected but OPENAI_API_KEY is not configured.")
        split = OPENAI_SPLIT_CHOICES[pref]
        effort = split["effort"]
        roles = ModelRoles(provider="openai", script=split["planner"], storyboard=split["planner"],
                           animation=split["coder"], repair=split["coder"], fallback=None,
                           script_effort=effort, storyboard_effort=effort,
                           animation_effort=effort, repair_effort=effort)
    elif pref == "openai":
        if not openai_api_key():
            raise ProviderUnavailableError(
                "OpenAI selected but OPENAI_API_KEY is not configured."
            )
        roles = _single_model_roles("openai", _env("OPENAI_MODEL", DEFAULT_OPENAI_MODEL))
    elif pref in (
        "deepseek",
        "deepseek-v4",
        "deepseek-flash-high",
        "deepseek-0731",
        "deepseek-chat",
        "deepseek-v4-low",
        "deepseek-v4-high",
        "deepseek-v4-xhigh",
        "deepseek-v4-max",
        "deepseek-max",
    ):
        if not deepseek_api_key():
            raise ProviderUnavailableError(
                "DeepSeek selected but DEEPSEEK_API_KEY is not configured."
            )
        model = "deepseek-flash"
        roles = ModelRoles(provider="deepseek", script=model, storyboard=model,
                           animation=model, repair=model, fallback=None,
                           script_effort="high", storyboard_effort="high",
                           animation_effort="high", repair_effort="high")
    elif gemini_api_key():
        roles = _gemini_roles()
    elif claude_api_key():
        roles = _single_model_roles("claude", _env("CLAUDE_MODEL", DEFAULT_CLAUDE_MODEL))
    elif openai_api_key():
        roles = _single_model_roles("openai", _env("OPENAI_MODEL", DEFAULT_OPENAI_MODEL))
    else:
        raise ProviderUnavailableError(
            "No API key found. Configure GEMINI_API_KEY, CLAUDE_API_KEY, or OPENAI_API_KEY."
        )

    validate_animation_model(roles)
    return roles


# --------------------------------------------------------------------------- #
# Canonical per-job model selection (strict / no-fallback enforcement)
# --------------------------------------------------------------------------- #


def is_explicit_selection(provider_preference: str) -> bool:
    """True when the user explicitly picked one concrete model/provider."""
    pref = (provider_preference or "auto").strip().lower()
    return pref in GEMINI_UI_VALUES or pref in OPENAI_CHOICES or pref in OPENAI_SPLIT_CHOICES or pref in ("claude", "openai", "deepseek-flash-high", DEEPGEM_UI_VALUE, GEMTERRA_UI_VALUE)


@dataclass(frozen=True)
class ModelSelection:
    """The authoritative, per-job record of what the user selected.

    Created once at job creation and reused for *every* LLM stage (script,
    storyboard, Manim generation, Manim repair) including after the
    scene-review ``/api/generate/continue`` resume, so a job can never drift
    onto a different model or provider midway.
    """

    ui_value: str
    provider: str
    roles: ModelRoles
    strict: bool

    @property
    def model(self) -> str:
        """The single selected model ID (identical across roles in strict mode)."""
        return self.roles.script

    @property
    def is_hybrid(self) -> bool:
        return self.ui_value in (
            HYBRID_UI_VALUE, DEEPGEM_UI_VALUE, GEMTERRA_UI_VALUE,
        )

    @property
    def display_model(self) -> str:
        """Human-facing selection label; exact IDs remain available per role."""
        if self.ui_value in ("deephybrid-pro", "deep-hybrid-pro", "deephybrid"):
            return "Deephybrid-pro"
        if self.ui_value == DEEPGEM_UI_VALUE:
            return "DeepGem"
        if self.ui_value == GEMTERRA_UI_VALUE:
            return "GemTerra"
        if self.ui_value in OPENAI_SPLIT_CHOICES:
            return OPENAI_SPLIT_CHOICES[self.ui_value]["label"]
        return "Hybrid Mode" if self.is_hybrid else self.model

    def model_for(self, role: str) -> str:
        return self.roles.for_role(role)

    def audit(self) -> dict:
        """Safe, loggable routing record (contains no secrets)."""
        return {
            "ui_selection": self.ui_value,
            "provider": self.provider,
            "routing_mode": "hybrid" if self.is_hybrid else ("strict" if self.strict else "auto"),
            "strict_model": self.strict,
            "fallback_enabled": (not self.strict) and bool(self.roles.fallback),
            "fallback_model": None if self.strict else self.roles.fallback,
            "models": {
                "script": self.roles.script,
                "storyboard": self.roles.for_role("storyboard"),
                "animation": self.roles.animation,
                "repair": self.roles.repair,
            },
            "reasoning_effort": {
                role: self.roles.effort_for(role)
                for role in ("script", "storyboard", "animation", "repair")
                if self.roles.effort_for(role)
            },
            "hybrid": ({
                **({"planner_model": self.roles.script, "coder_model": gemterra_coder_model(),
                    "coder_effort": GEMTERRA_EFFORT,
                    "scene_policy": "text-light scenes on Gemini, object-heavy on Terra; Terra takes over failures",
                    } if self.ui_value == GEMTERRA_UI_VALUE else {}),
                "fast_model": self.roles.script,
                "visual_model": self.roles.for_role("storyboard"),
                "scene_policy": "complexity routing with one visual anchor",
                **({
                    "storyboard_provider": "gemini",
                    "scene_provider": "deepseek",
                    "two_d_model": self.roles.animation,
                    "spatial_model": self.roles.repair,
                    "two_d_effort": self.roles.animation_effort,
                    "spatial_effort": self.roles.repair_effort,
                } if self.ui_value == DEEPGEM_UI_VALUE else {}),
            } if self.is_hybrid else None),
        }


def resolve_model_selection(provider_preference: str = "auto") -> ModelSelection:
    """Resolve the UI preference into the canonical per-job selection record.

    An explicit UI model pick implies **strict mode**: retry only that exact
    model, never switch model or provider. ``LLM_ALLOW_FALLBACK=true`` is the
    only way to opt back into fallback, and even then it is recorded in the
    job audit.
    """
    pref = (provider_preference or "auto").strip().lower()
    roles = resolve_model_roles(pref)
    explicit = is_explicit_selection(pref)
    # Strict by default for an explicit pick; opt-in override only.
    strict = explicit and not _env_bool("LLM_ALLOW_FALLBACK", False)
    return ModelSelection(ui_value=pref, provider=roles.provider, roles=roles, strict=strict)



# --------------------------------------------------------------------------- #
# Visual-direction / visual-QA configuration
# --------------------------------------------------------------------------- #

DEFAULT_GLOBAL_VISUAL_STYLE = (
    "One coherent visual language across the whole video: a pure black "
    "(#000000) canvas set by the runner, a restrained semantic palette (one base hue, one "
    "accent, and neutrals), clean high-contrast sans-serif typography, generous "
    "negative space, and calm cinematic pacing. Create depth through scale, value, "
    "opacity, and stroke hierarchy while keeping the teaching object dominant. "
    "Use a discovery rhythm: quick setup, slow decisive reveal, one short insight "
    "hold, then a brisk transfer or application. "
    "Scenes share this language but must NOT look identical - vary composition, "
    "metaphor, and purposeful motion from scene to scene."
)


@dataclass(frozen=True)
class VisualConfig:
    """Toggles + thresholds for the visual-direction and visual-QA systems."""

    storyboard_enabled: bool = True
    visual_repair_attempts: int = 1
    # Advisory QA remains visible in reports but does not automatically spend
    # another LLM call and full render unless explicitly opted in.
    auto_repair_advisory_qa: bool = False
    contact_sheet_enabled: bool = True
    visual_qa_enabled: bool = True
    global_style: str = DEFAULT_GLOBAL_VISUAL_STYLE
    manim_quality: str = "low"  # low -> -ql/480p15, high -> -qh/1080p60
    # Frames sampled per scene for QA. This is the RESOLUTION of every temporal
    # measurement downstream: static-run length is counted in steps of
    # duration/frames_per_scene, so at 3 frames a "trailing static run" could
    # only ever be 0, 1/3 or 2/3 of the clip — measured across 13 benchmark runs
    # it returned exactly 0.67 on 12 of 16 scenes, which read as a precise
    # finding but was quantisation. 12 gives sub-second precision on a ~9s
    # scene, and also makes the all-frames-blank test meaningfully harder to
    # pass by luck (a fully blank scene shipped undetected at 3).
    # Cost is a few extra FFmpeg stills per scene against ~40s of compile.
    frames_per_scene: int = 12
    # QA heuristic thresholds (frame brightness is 0-255).
    # NOTE: Manim scenes are dark by default, so "blank" is judged primarily by
    # how little *content* a frame has, not by absolute brightness.
    blank_content_ratio: float = 0.0025  # < this fraction of content -> blank
    white_min_brightness: float = 247.0
    min_stddev: float = 1.5
    edge_content_ratio: float = 0.020
    near_identical_mae: float = 4.0
    # Retained for the first-vs-last "no meaningful change" test, which compares
    # two deliberately distant frames where a whole-canvas mean still works.
    min_scene_change_mae: float = 2.0
    # Motion floor for frozen-passage detection, as a fraction of VISIBLE
    # CONTENT that changed between consecutive samples (see
    # visual_qa.motion_between). Calibrated on 77 benchmark scenes: the old
    # whole-canvas MAE test flagged 84% of them as containing a long frozen
    # run, this flags 10%, and spot-checks confirm the 74-point difference was
    # false positives on sparse-but-animating frames.
    min_scene_motion: float = 0.05
    # Longest frozen tail tolerated before a scene is regenerated with more
    # visual beats instead of shipping a still frame.
    max_tail_pad_seconds: float = 0.75
    # A frozen stretch longer than this anywhere in a scene is flagged.
    max_static_run_seconds: float = 3.0
    # Scenes compiled concurrently. Measured over 13 benchmark runs, Manim
    # compilation is 79% of total wall clock (251 of 316 minutes) and is pure
    # CPU work that is independent per scene — each scene already renders into
    # its own media_dir precisely so concurrent runs cannot collide (see
    # media_paths.scene_media_dir, verified at 4 concurrent renders).
    #
    # Two workers are the safe default for laptop CPUs. A measured 12-thread
    # mobile i7 run with four workers pushed ordinary 10-second scenes past the
    # timeout together. Raise RENDER_WORKERS only after host benchmarking.
    render_workers: int = 2


def get_visual_config() -> VisualConfig:
    """Build the visual-direction/QA configuration from the environment."""
    return VisualConfig(
        storyboard_enabled=_env_bool("STORYBOARD_ENABLED", True),
        visual_repair_attempts=max(0, _env_int("VISUAL_REPAIR_ATTEMPTS", 1)),
        auto_repair_advisory_qa=_env_bool("AUTO_REPAIR_ADVISORY_QA", False),
        contact_sheet_enabled=_env_bool("CONTACT_SHEET_ENABLED", True),
        visual_qa_enabled=_env_bool("VISUAL_QA_ENABLED", True),
        global_style=_env("GLOBAL_VISUAL_STYLE", DEFAULT_GLOBAL_VISUAL_STYLE),
        manim_quality=_env("MANIM_QUALITY", "low").lower(),
        frames_per_scene=max(1, _env_int("QA_FRAMES_PER_SCENE", 12)),
        render_workers=max(1, min(8, _env_int("RENDER_WORKERS", 2))),
        blank_content_ratio=_env_float("QA_BLANK_CONTENT_RATIO", 0.0025),
        white_min_brightness=_env_float("QA_WHITE_MIN_BRIGHTNESS", 247.0),
        min_stddev=_env_float("QA_MIN_STDDEV", 1.5),
        edge_content_ratio=_env_float("QA_EDGE_CONTENT_RATIO", 0.020),
        near_identical_mae=_env_float("QA_NEAR_IDENTICAL_MAE", 4.0),
        min_scene_motion=_env_float("QA_MIN_SCENE_MOTION", 0.05),
        min_scene_change_mae=_env_float("QA_MIN_SCENE_CHANGE_MAE", 2.0),
        max_tail_pad_seconds=_env_float("QA_MAX_TAIL_PAD_SECONDS", 0.75),
        max_static_run_seconds=_env_float("QA_MAX_STATIC_RUN_SECONDS", 3.0),
    )
