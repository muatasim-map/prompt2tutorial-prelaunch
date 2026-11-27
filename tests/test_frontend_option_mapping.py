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


def test_visible_model_values_are_canonical_backend_selections():
    values = set(_select_values("llm-select"))
    assert values == {
        "deepgem", "deephybrid-pro", "deepseek-v4-low", "deepseek-v4-high",
        "deepseek-v4-xhigh", "deepseek-v4-max", "hybrid",
        "gemini-3.5-flash-lite", "gemini-3.6-flash", "claude", "openai",
    }
    assert "deepgem" in values
    assert values - {
        "deepgem", "deephybrid-pro", "deepseek-v4-low", "deepseek-v4-high",
        "deepseek-v4-xhigh", "deepseek-v4-max", "hybrid", "claude", "openai",
    } <= config.GEMINI_UI_VALUES


def test_model_description_config_matches_visible_model_values():
    for value in _select_values("llm-select"):
        assert re.search(rf"(?:^|\n)\s*['\"]?{re.escape(value)}['\"]?:", UI_CONFIG)


def test_canonical_gemini_options_use_the_selected_model_for_every_role(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    for value, expected in (
        ("gemini-3.5-flash-lite", "gemini-3.5-flash-lite"),
        ("gemini-3.6-flash", "gemini-3.6-flash"),
    ):
        selection = config.resolve_model_selection(value)
        assert selection.provider == "gemini"
        assert all(selection.model_for(role) == expected for role in (
            "script", "storyboard", "animation", "repair",
        ))


def test_voice_selection_remains_language_authoritative():
    assert "VOICE_LANGUAGES" in JS
    assert "languageSelect.value = languageForVoice" in JS
    assert "applyLessonLanguage()" in JS
    assert "p2l:valuechange" in JS
