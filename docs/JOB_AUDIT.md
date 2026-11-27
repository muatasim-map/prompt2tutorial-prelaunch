# Retained-job audit

Source: `Prompt 2 tutorial/prompt2tutorial/media/jobs` (older local checkout, not the prelaunch code). 335 non-test jobs; 245 have a manifest. Script: scratchpad `survey.py`/`errs.py` (reads `logs/manifest.json`, `logs/job.log`, `logs/scene_*_error.json`).

## Outcomes (jobs with manifest)
completed 103, failed 86, awaiting_review 37, queued 11, rendering/running 4.
Models: gemini-3.5-flash-lite 190, Hybrid 10, DeepGem 8, gemini-3.6-flash 6, Deephybrid-pro 6, deepseek 8.

## Scene error clusters (confirmed from error JSON)
| Count | Category | Cause |
|---|---|---|
| 34 | invalid_output | `invalid JSON: Expecting value` after two repairs (cause of bad JSON = hypothesis: truncation/fences; not yet inspected) |
| 26 | render_failed | compile timeout |
| 26+16 | rate_limit | free-tier daily quota (RESOURCE_EXHAUSTED), not a code bug |
| 10 | transient | UNAVAILABLE under strict mode, no fallback by design |
| 9 | chapter_render_failed | validator rejections: decorative/no-op motion, no geometric development |
| 4 | chapter_render_failed | invented Manim name `CYAN` |
| 3 | invalid_output | unclosed paren; unqualified `rate_functions` easing |
| 1 | invalid_manim_api | invented `scale_in_place` |

## Visual QA flags across all jobs (confirmed)
long_static_run 384, static_end_padding 313, text_below_minimum_size 228, content_near_edge 156, too_many_text_mobjects 119, near_identical_to_previous_scene 75, no_meaningful_change 57, av_drift 15.

## Duration
Completed jobs: actual/target median 1.04, max 1.47 (e.g. 30s target -> 44.2s; 180s -> 247.7s).

## Worked example: job 01a7ac53 "why honey combs are hexagonal" (target 180s, actual 247.7s, $0.038)
- Completed with a warning recommending review of 15 of 19 scenes.
- Scene 17 failed generation after two repairs (invented `scale_in_place`) yet a scene 17 frame exists in the contact sheet; how it was substituted is not yet traced.
- Scenes 8, 9, 10, 12, 14, 18, 19 have static runs of 5-8s while narration continues.
- Contact sheet: scene 1 (hex ring), 2 (single hexagon) and 13/14 (circle grids) are generic; scene 10 has overlapping labels and clipped axis text; scene 12 clips hexagons at the frame edge; scene 19 is a text-node diagram.
- Visible reasoning is weak: the key step (circles leave gaps, hexagons tile) appears as separate static panels (scenes 4, 5, 7), not one transforming object.

## Not yet done
Frame-level review of other jobs, tracing prompts for the invalid-JSON cluster, timestamped examples in footage, internal planning notes in footage (not found in the one job viewed).
