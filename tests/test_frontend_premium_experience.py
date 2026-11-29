"""Static contracts for the premium studio experience.

These assertions protect the UX details that are easy to regress while keeping
the backend-facing form and control IDs unchanged.
"""

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "src" / "frontend" / "index.html").read_text(encoding="utf-8")
JS = (ROOT / "src" / "frontend" / "app.js").read_text(encoding="utf-8")
CSS = (ROOT / "src" / "frontend" / "style.css").read_text(encoding="utf-8")


PRESERVED_IDS = (
    "video-form",
    "topic-input",
    "explanation-mode-select",
    "curriculum-profile-select",
    "llm-select",
    "duration-select",
    "tts-toggle",
    "bypass-cache-checkbox",
    "bypass-scene-cache-checkbox",
    "generate-btn",
    "review-section",
    "progress-section",
    "result-section",
)


def test_backend_facing_control_ids_remain_unique():
    for element_id in PRESERVED_IDS:
        assert HTML.count(f'id="{element_id}"') == 1


def test_primary_action_is_promoted_into_a_studio_action_dock():
    assert 'class="generation-action-dock"' in HTML
    assert HTML.index('class="generation-action-dock"') < HTML.index(
        'class="lesson-direction-panel"'
    )
    assert "position: sticky" in CSS
    assert ".generation-action-dock" in CSS


def test_mobile_grid_children_are_allowed_to_shrink_without_overflow():
    assert ".lesson-direction-grid > *" in CSS
    assert ".controls-grid > *" in CSS
    assert "min-width: 0" in CSS


def test_mobile_header_keeps_navigation_and_theme_control_inside_viewport():
    assert "@media (max-width: 480px)" in CSS
    assert ".header .nav-link" in CSS
    assert ".header .theme-toggle" in CSS


def test_cursor_and_motion_are_capability_gated():
    assert "(prefers-reduced-motion: reduce)" in JS
    assert "(hover: hover) and (pointer: fine)" in JS
    assert "has-custom-cursor" in JS
    assert "@media (prefers-reduced-motion: reduce)" in CSS
    assert "@media (pointer: coarse), (hover: none)" in CSS


def test_motion_system_uses_one_gpu_friendly_animation_loop():
    assert "requestAnimationFrame(frame)" in JS
    assert "translate3d" in JS
    assert "left =" not in JS
    assert "top =" not in JS


def test_result_state_avoids_unverified_resolution_and_frame_rate_claims():
    for unsupported_claim in (
        "1080p 60FPS",
        "1080p Manim CE",
        "high-resolution Manim animation",
    ):
        assert unsupported_claim not in HTML


def test_dynamic_studio_states_are_named_accessible_regions():
    assert 'id="review-section" class="review-section hidden" role="region"' in HTML
    assert 'aria-labelledby="review-title"' in HTML
    assert 'id="progress-section" class="progress-section hidden" role="region"' in HTML
    assert 'aria-labelledby="progress-title"' in HTML
    assert 'id="result-section" class="result-section hidden" role="region"' in HTML
    assert 'aria-labelledby="result-title"' in HTML


def test_cost_audit_control_is_a_real_keyboard_accessible_button():
    assert '<button type="button" class="meta-badge meta-cost-badge"' in HTML
    assert 'id="meta-cost-badge"' in HTML


def test_flash_lite_medium_is_the_default_model_and_two_minutes_the_default_length():
    assert '<option value="flash-lite-medium" selected>' in HTML
    assert '<option value="120" selected>' in HTML
    assert 'id="llm-select-help"' in HTML
    assert 'aria-describedby="llm-select-help"' in HTML
    assert "HYBRID_MODE_DESCRIPTION" in JS
    assert "llmSelect.addEventListener('change', updateModelDescription)" in JS


def test_cache_bypass_is_enabled_by_default_for_fresh_lessons():
    assert 'id="bypass-cache-checkbox" autocomplete="off" checked' in HTML
    assert 'id="bypass-scene-cache-checkbox" autocomplete="off" checked' in HTML
    assert "bypassCacheCheckbox.checked = true" in JS
    assert "bypassSceneCacheCheckbox.checked = true" in JS
