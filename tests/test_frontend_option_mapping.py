"""Contract tests for visible dropdown values and their backend meanings."""

from __future__ import annotations

import re
from pathlib import Path

import config


ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "src" / "frontend" / "index.html").read_text(encoding="utf-8")
JS = (ROOT / "src" / "frontend" / "app.js").read_text(encoding="utf-8")
UI_CONFIG = (ROOT / "src" / "frontend" / "ui-config.js").read_text(encoding="utf-8")


def _select_values(select_id: str) -> list[str]:
    block = re.search(
        rf'<select id="{re.escape(select_id)}".*?</select>', HTML, re.DOTALL,
    )
    assert block, select_id
    return re.findall(r'<option value="([^"]+)"', block.group(0))


def test_each_visible_select_has_unique_values():
    for select_id in (
        "explanation-mode-select", "curriculum-profile-select", "language-select",
        "llm-select", "duration-select", "tts-provider-select", "tts-voice-select",
    ):
        values = _select_values(select_id)
        assert len(values) == len(set(values)), select_id


def test_visible_model_values_are_canonical_backend_selections(monkeypatch):
    """Every model Studio offers must resolve to a real backend selection.

    The old version pinned an exact list that drifted from the UI as routes
    were added. The contract that matters is that no visible option is
    rejected by the backend, whichever keys are configured.
    """
    for key in ("GEMINI_API_KEY", "OPENAI_API_KEY", "DEEPSEEK_API_KEY"):
        monkeypatch.setenv(key, "test-key")
    values = _select_values("llm-select")
    assert values == [
        "flash-lite-medium", "flash-lite-high", "sol-low", "terra-low",
        "luna-low", "luna-medium", "hybrid",
    ]
    assert values[0] == config.DEFAULT_MODEL
    assert _select_values("story-model-select") == ["flash-lite", "terra", "sol", "luna"]
    assert _select_values("coder-model-select") == ["flash-lite", "terra", "sol", "luna"]
    for value in values:
        if value == "hybrid":
            value = config.hybrid_value("flash-lite", "terra")
        selection = config.resolve_model_selection(value)
        assert selection.ui_value == value
        assert selection.roles.script and selection.roles.animation and selection.roles.repair


def test_model_description_config_matches_visible_model_values():
    for value in _select_values("llm-select"):
        assert re.search(rf"(?:^|\n)\s*['\"]?{re.escape(value)}['\"]?:", UI_CONFIG)


def test_flash_lite_options_use_flash_lite_for_every_role(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    for value, level in (("flash-lite-medium", "medium"), ("flash-lite-high", "high")):
        selection = config.resolve_model_selection(value)
        assert selection.provider == "gemini"
        for role in ("script", "storyboard", "animation", "repair"):
            assert selection.model_for(role) == "gemini-3.5-flash-lite"
            assert selection.effort_for(role) == level


def test_hybrid_pickers_are_sent_only_for_hybrid():
    assert "story_model: document.getElementById('story-model-select').value" in JS
    assert "llmSelect.value === 'hybrid'" in JS


def test_voice_selection_remains_language_authoritative():
    assert "VOICE_LANGUAGES" in JS
    assert "languageSelect.value = languageForVoice" in JS
    assert "applyLessonLanguage()" in JS
    assert "p2l:valuechange" in JS
