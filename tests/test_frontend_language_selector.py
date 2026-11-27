from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "src" / "frontend" / "index.html").read_text(encoding="utf-8")
JS = (ROOT / "src" / "frontend" / "app.js").read_text(encoding="utf-8")


def test_selector_exposes_supported_languages_with_english_default():
    assert 'id="language-select"' in HTML
    assert '<option value="en" selected>English</option>' in HTML
    assert 'value="ar"' in HTML
    assert 'value="ta"' in HTML
    assert 'value="es"' in HTML
    assert 'value="fr"' in HTML


def test_language_is_sent_and_voice_mapping_is_explicit():
    assert "language: languageSelect" in JS
    assert "en-US-AndrewMultilingualNeural" in JS
    assert "ar-SA-HamedNeural" in JS
    assert "ta-IN-ValluvarNeural" in JS
    assert "es-MX-JorgeNeural" in JS
    assert "fr-FR-HenriNeural" in JS


def test_duration_mismatch_has_a_prominent_actionable_error_panel():
    assert 'id="generation-error"' in HTML
    assert "Narration does not fit the selected duration" in JS
    assert "Shorten the script or choose a longer video duration" in JS


def test_review_runtime_is_language_aware_and_non_blocking():
    assert "NARRATION_WORDS_PER_SECOND" in JS
    assert "ta: 2.2" in JS
    assert "es: 2.3" in JS
    assert "fr: 2.2" in JS
    assert "currentNarrationWordsPerSecond" in JS
    assert "planning target" in JS
    assert "too short" not in JS
    assert "too long" not in JS
