"""Protect the small, explicit boundary for static frontend policy."""

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "src" / "frontend" / "index.html").read_text(encoding="utf-8")
JS = (ROOT / "src" / "frontend" / "app.js").read_text(encoding="utf-8")
CONFIG = (ROOT / "src" / "frontend" / "ui-config.js").read_text(encoding="utf-8") if (ROOT / "src" / "frontend" / "ui-config.js").exists() else ""


def test_ui_config_loads_before_the_application_controller():
    assert HTML.index('/static/ui-config.js') < HTML.index('/static/app.js')


def test_application_controller_consumes_the_explicit_config_boundary():
    assert "window.P2L_UI_CONFIG" in CONFIG
    assert "window.P2L_UI_CONFIG" in JS
    assert "EXPLANATION_MODE_DESCRIPTIONS" in JS
    assert "MODEL_DESCRIPTIONS" in JS
