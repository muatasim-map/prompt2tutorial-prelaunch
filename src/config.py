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
from dataclasses import dataclass
from typing import Optional, Sequence

# Shared user-input contract. The frontend mirrors this value, while the API
# remains the authoritative boundary for clients that do not use the UI.
MAX_TOPIC_CHARS = 2000

# Studio and API defaults (a request that omits these fields gets them).
DEFAULT_MODEL = "flash-lite-medium"
DEFAULT_DURATION_SECONDS = 120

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
# Model catalog: the only models a user can pick
# --------------------------------------------------------------------------- #

@dataclass(frozen=True)
class ModelSpec:
    """One selectable model: provider, concrete id and reasoning level."""

    provider: str
    model: str
    effort: str  # Gemini thinking level or OpenAI reasoning_effort
    label: str


FLASH_LITE_MODEL = "gemini-3.5-flash-lite"

# Single-model routes: one model runs every stage.
SINGLE_MODELS = {
    "flash-lite-medium": ModelSpec("gemini", FLASH_LITE_MODEL, "medium", "Gemini 3.5 Flash Lite Medium"),
    "flash-lite-high": ModelSpec("gemini", FLASH_LITE_MODEL, "high", "Gemini 3.5 Flash Lite High"),
    "sol-low": ModelSpec("openai", "openai/gpt-6.2-sol", "low", "GPT-6.2 Sol Low"),
    "terra-low": ModelSpec("openai", "openai/gpt-6.1-terra", "low", "GPT-6.1 Terra Low"),
    "luna-low": ModelSpec("openai", "openai/gpt-6-luna", "low", "GPT-6 Luna Low"),
    "luna-medium": ModelSpec("openai", "openai/gpt-6-luna", "medium", "GPT-6 Luna Medium"),
}

# Hybrid: one model writes the script and storyboard, another writes and
# repairs the scene code. The level is fixed per model (not user-selectable).
HYBRID_UI_VALUE = "hybrid"
HYBRID_MODELS = {
    "flash-lite": ModelSpec("gemini", FLASH_LITE_MODEL, "medium", "Gemini 3.5 Flash Lite"),
    "terra": ModelSpec("openai", "openai/gpt-6.1-terra", "low", "GPT-6.1 Terra"),
    "sol": ModelSpec("openai", "openai/gpt-6.2-sol", "low", "GPT-6.2 Sol"),
    "luna": ModelSpec("openai", "openai/gpt-6-luna", "low", "GPT-6 Luna"),
}

DEFAULT_CLAUDE_MODEL = "claude-sonnet-4-5"
DEFAULT_OPENAI_MODEL = "gpt-4.1"


class ProviderUnavailableError(RuntimeError):
    """Raised when no API key is available for any usable provider."""


class UnknownModelError(ProviderUnavailableError):
    """The requested model value is not one of the supported choices."""


def hybrid_value(story: str, coder: str) -> str:
    """Compose the persisted selection string for a hybrid pick."""
    return f"{HYBRID_UI_VALUE}:{story}+{coder}"


def parse_hybrid(pref: str) -> tuple[str, str]:
    """Split ``hybrid:<story>+<coder>`` and validate both parts."""
    head, _, rest = (pref or "").partition(":")
    story, _, coder = rest.partition("+")
    if head != HYBRID_UI_VALUE or story not in HYBRID_MODELS or coder not in HYBRID_MODELS:
        raise UnknownModelError(
            "Hybrid needs a story model and a coder model, each one of: "
            + ", ".join(HYBRID_MODELS)
        )
    return story, coder


def supported_model_values() -> list[str]:
    return [*SINGLE_MODELS, HYBRID_UI_VALUE]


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


def _roles_for(spec: ModelSpec) -> ModelRoles:
    """One model, one reasoning level, for every pipeline role."""
    return ModelRoles(
        provider=spec.provider, script=spec.model, storyboard=spec.model,
        animation=spec.model, repair=spec.model, fallback=None,
        script_effort=spec.effort, storyboard_effort=spec.effort,
        animation_effort=spec.effort, repair_effort=spec.effort,
    )


def _require_key(spec: ModelSpec) -> None:
    if spec.provider == "gemini" and not gemini_api_key():
        raise ProviderUnavailableError(
            f"{spec.label} selected but GEMINI_API_KEY/GOOGLE_API_KEY is not configured."
        )
    if spec.provider == "openai" and not openai_api_key():
        raise ProviderUnavailableError(f"{spec.label} selected but OPENAI_API_KEY is not configured.")


def story_roles_for(pref: str) -> Optional[ModelRoles]:
    """Roles for the script and storyboard when a hybrid splits them from the coder.

    Returns ``None`` for single-model picks (one service runs everything).
    """
    pref = (pref or "").strip().lower()
    if not pref.startswith(HYBRID_UI_VALUE + ":"):
        return None
    story, _coder = parse_hybrid(pref)
    return _roles_for(HYBRID_MODELS[story])


def resolve_model_roles(provider_preference: str = DEFAULT_MODEL) -> ModelRoles:
    """Resolve a supported model value to the roles that write the scene code.

    ``flash-lite-medium`` and friends run every stage on one model.
    ``hybrid:<story>+<coder>`` returns the coder's roles; the story model is
    available from :func:`story_roles_for`.

    Raises:
        UnknownModelError: the value is not a supported choice.
        ProviderUnavailableError: a needed API key is missing.
    """
    pref = (provider_preference or DEFAULT_MODEL).strip().lower()
    if pref in SINGLE_MODELS:
        spec = SINGLE_MODELS[pref]
        _require_key(spec)
        roles = _roles_for(spec)
    elif pref.startswith(HYBRID_UI_VALUE + ":"):
        story, coder = parse_hybrid(pref)
        _require_key(HYBRID_MODELS[story])
        _require_key(HYBRID_MODELS[coder])
        roles = _roles_for(HYBRID_MODELS[coder])
    else:
        raise UnknownModelError(
            f"Model '{provider_preference}' is not supported. Choose one of: "
            + ", ".join(supported_model_values())
        )
    validate_animation_model(roles)
    return roles


# --------------------------------------------------------------------------- #
# Canonical per-job model selection (strict / no-fallback enforcement)
# --------------------------------------------------------------------------- #


@dataclass(frozen=True)
class ModelSelection:
    """The authoritative, per-job record of what the user selected.

    Created once at job creation and reused for *every* LLM stage, including
    after the scene-review ``/api/generate/continue`` resume, so a job can
    never drift onto a different model partway through. ``roles`` are the
    scene-code roles; ``story_roles`` is set only for a hybrid whose story
    model differs from its coder.
    """

    ui_value: str
    provider: str
    roles: ModelRoles
    strict: bool = True
    story_roles: Optional[ModelRoles] = None

    @property
    def model(self) -> str:
        """The model that writes the script (story model for a hybrid)."""
        return (self.story_roles or self.roles).script

    @property
    def is_hybrid(self) -> bool:
        return self.story_roles is not None

    @property
    def is_split(self) -> bool:
        """True when script/storyboard run on a different service than scenes."""
        sr = self.story_roles
        return sr is not None and (
            sr.provider != self.roles.provider or sr.script != self.roles.animation
            or sr.script_effort != self.roles.animation_effort
        )

    @property
    def display_model(self) -> str:
        if self.ui_value in SINGLE_MODELS:
            return SINGLE_MODELS[self.ui_value].label
        if self.is_hybrid:
            story, coder = parse_hybrid(self.ui_value)
            return f"Hybrid: {HYBRID_MODELS[story].label} + {HYBRID_MODELS[coder].label}"
        return self.model

    def model_for(self, role: str) -> str:
        if role in ("script", "storyboard") and self.story_roles is not None:
            return self.story_roles.for_role(role)
        return self.roles.for_role(role)

    def effort_for(self, role: str) -> str:
        if role in ("script", "storyboard") and self.story_roles is not None:
            return self.story_roles.effort_for(role)
        return self.roles.effort_for(role)

    def audit(self) -> dict:
        """Safe, loggable routing record (contains no secrets)."""
        roles = ("script", "storyboard", "animation", "repair")
        return {
            "ui_selection": self.ui_value,
            "provider": self.provider,
            "routing_mode": "hybrid" if self.is_hybrid else "strict",
            "strict_model": self.strict,
            "fallback_enabled": False,
            "fallback_model": None,
            "models": {role: self.model_for(role) for role in roles},
            "reasoning_effort": {
                role: self.effort_for(role) for role in roles if self.effort_for(role)
            },
        }


def resolve_model_selection(provider_preference: str = DEFAULT_MODEL) -> ModelSelection:
    """Resolve the UI preference into the canonical per-job selection record."""
    pref = (provider_preference or DEFAULT_MODEL).strip().lower()
    roles = resolve_model_roles(pref)
    return ModelSelection(
        ui_value=pref, provider=roles.provider, roles=roles, strict=True,
        story_roles=story_roles_for(pref),
    )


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
