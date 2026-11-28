# Prompt2Learn code map

Prompt2Learn (P2L.ai) turns a lesson question into an original narrated Manim video. The Studio lets users review and edit a storyboard before rendering. The product goal is a playable, accurate explanation with recognizable subjects and visible changes that show why the answer follows.

## Start here

- [run.py](run.py) starts the local server, using the project virtual environment when available. `npm run dev` delegates to the same launcher. [src/main.py](src/main.py) serves Studio and the Flask API. With the managed launcher, source edits trigger a restart after generation workers finish. The server exposes build and readiness information at `/api/health`.
- [src/frontend/index.html](src/frontend/index.html) holds the Studio controls and result panels. [src/frontend/ui-config.js](src/frontend/ui-config.js) defines selector help. [src/frontend/app.js](src/frontend/app.js) owns storyboard editing, job restoration, progress polling and playback. Start at `restoreActiveJob`, `startProgressPolling` or `showResult`.
- [README.md](README.md) covers setup and supported workflows. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) gives architecture background. For behavior and defaults, check the relevant source and the saved job.

## Follow a job

| Stage | Where to read |
|---|---|
| Start, approve, retry | [src/main.py](src/main.py) exposes `POST /api/generate`, `/api/generate/continue`, `/api/generate/retry` and `/api/generate/retry-scene`. [src/video_generator.py](src/video_generator.py) owns worker startup and job orchestration. |
| Model and provider routing | [src/config.py](src/config.py) resolves the UI choice in `resolve_model_selection` and `resolve_model_roles`. In [src/video_generator.py](src/video_generator.py), check `_job_selection`, `build_provider_client` and stage-specific service selection. [src/llm_service.py](src/llm_service.py) builds provider requests and handles retries. Read these together when changing a route or reasoning level. |
| Script and storyboard | `generate_script_workflow` calls [src/animations.py](src/animations.py) for script generation. After approval, `generate_rendering_workflow` calls [src/storyboard.py](src/storyboard.py) for visual direction. [src/schemas.py](src/schemas.py) validates structured data. |
| Speech and timing | [src/tts_generator.py](src/tts_generator.py) synthesizes and caches narration fragments. The render workflow consumes measured durations and uses [src/subtitle_generator.py](src/subtitle_generator.py) for captions. In `video_generator.py`, inspect `append_duration_sync` and the narration and assembly stages together. |
| Scene authoring and repair | Start at `_render_scene` and `_generate_and_compile` in [src/video_generator.py](src/video_generator.py). [src/manim_generator.py](src/manim_generator.py) builds generation and repair requests. [src/manim_prompt_policy.py](src/manim_prompt_policy.py) and [src/domain_guidance.py](src/domain_guidance.py) supply authoring guidance. [src/manim_preflight.py](src/manim_preflight.py), [src/scene_checks.py](src/scene_checks.py), [src/repair_quality.py](src/repair_quality.py) and [src/scene_render_policy.py](src/scene_render_policy.py) cover validation and recovery decisions. |
| Rendering, review and delivery | [src/concat_video.py](src/concat_video.py) runs Manim. [src/render_scheduler.py](src/render_scheduler.py) manages compile concurrency. [src/visual_qa.py](src/visual_qa.py) measures rendered frames and flags defects. [src/delivery_quality.py](src/delivery_quality.py) summarizes delivery quality. [src/ffmpeg_utils.py](src/ffmpeg_utils.py) supports assembly and media validation. |

TerraGem and SolGem use Gemini for script and storyboard and the chosen OpenAI route for Manim authoring and repair. SolTerra (Sol plans, Terra codes and repairs) and TerraSol (the reverse) are OpenAI-only splits at low effort, defined in `OPENAI_SPLIT_CHOICES` in [src/config.py](src/config.py). GemTerra (`gemterra`, config.py `route_gemterra_scenes`) is a cross-vendor route: Gemini 3.5 Flash-Lite writes the script and storyboard and the text-light scenes (storyboard `visual_complexity: low`, 2d, under 3 `must_show`, no formula/graph/number-line terms); every other scene, and any scene with a missing or unclear tag, goes to Terra low. Gemini scenes get a 3-round tool loop with no one-shot fallback; if it does not submit checked code, or a compile fails once, the scene continues on Terra (`handover` in video_generator.py, job-log event `tier_handover`). Rendered-frame checks currently use programmatic QA. Confirm the effective model per stage from job records before evaluating a hybrid.

## Scene tool calling

Scene code is written through native function calling, then falls back to the one-shot JSON flow on any failure.

- [src/llm_tools.py](src/llm_tools.py) holds `ToolSpec` and `run_tool_loop`, with one adapter per provider: OpenAI/DeepSeek Chat Completions (DeepSeek `reasoning_content` is sent back each turn), Gemini `FunctionDeclaration` with automatic calling off, and Claude `tool_use`. The loop runs at most `TOOL_MAX_ROUNDS` (5) rounds, nudges once if the model answers in text, and never raises. `LLMService.run_tools` is the entry point.
- [src/scene_tools.py](src/scene_tools.py) defines the four tools: `dry_run`, `check_layout` (text outside the safe frame or clipped, overlapping labels, text under 22, missing storyboard `must_show` items, delete-and-rebuild motion, text smears), `check_timing` (motion seconds against narration, frozen tail over 1.5 s) and `submit` (accepted only if it validates and compiles). The three checks share one probe per code version, capped at `MAX_PROBES` (6).
- [src/scene_probe_runner.py](src/scene_probe_runner.py) is the probe subprocess. It runs the scene in Manim dry-run mode (no frames, about 2–6 s) and records the renderer clock per beat plus text and shape boxes after every `play`.
- `generate_manim_code(..., tool_workdir=...)` in [src/manim_generator.py](src/manim_generator.py) tries `_generate_with_tools` first. If the model runs out of rounds, the last compiled version is used. Tool-checked scenes skip the motion and text-morph revision calls in `_generate_and_compile`. `P2L_TOOL_CALLING=0` turns the loop off.
- Prompts: `split_static_sections` moves scene-independent blocks (implementation contract, animation vocabulary, colour roles and so on) into the system prompt, so the prefix is identical across scenes and cacheable. The user prompt is the scene brief. `build_tool_prompts` swaps the JSON response format for `TOOL_INSTRUCTIONS`.

## Visual style

- [src/visual_primitives.py](src/visual_primitives.py) defines `COLOR_FAMILIES`: 10 role families, each with a bright shade and a `_DEEP` shade, plus `TEXT_COLOR` and `AXIS_COLOR`, for 22 colours in `PALETTE_HEX`. Scenes import the role names (`SUBJECT`, `RESULT_DEEP`, ...). `DEFAULT_SCENE_BACKGROUND` is `#000000`.
- [src/style_enforcer.py](src/style_enforcer.py) runs `enforce_style` on every compile attempt. It rewrites background assignments to black and snaps off-palette hex and Manim colour names to the nearest palette colour. It changes colour values only, never motion or timing, and logs a `style_enforced` event.

## Cost, length and continuity guards

- **Spend cap:** with `P2L_MAX_JOB_COST_USD` set, the status sink from `_make_llm_status` carries `budget_exceeded`, and `LLMService.check_budget` refuses new calls (`budget_exceeded` category). Finished scenes are kept. Spend is seeded from the job log, so it covers both stages. There is no cap by default.
- **Script length:** `generate_script_workflow` calls `animations._enforce_target_duration` (up to two resize calls, 92–105% of target). If that fails it keeps the script and warns, and logs a `script_length` event. Planning uses 2.6 words per second; job 69c21633 measured 2.72.
- **Continuity:** a tool-checked scene stores its measured final frame in `_measured_endings`. When the previous scene finished first (scenes run in parallel), the next scene's brief includes it as `ending_objects`.

## Artifacts, caches and recovery

[src/media_paths.py](src/media_paths.py) defines `JobWorkspace` and cache paths. For a retained job, look under `media/jobs/<job-id>/` for the manifest, storyboard, code, narration, scene renders, QA artifacts and final output. [src/job_store.py](src/job_store.py) persists and restores job records. [src/cache_keys.py](src/cache_keys.py) defines script and scene cache identities. [src/job_analytics.py](src/job_analytics.py) aggregates job evidence.

Start recovery investigations at `retry_failed_generation` or `retry_scene_generation` in [src/video_generator.py](src/video_generator.py). Check whether the retry reused the approved script, narration, storyboard and successful sibling scenes. Compare the selected route, recorded stage and failure against the actual saved output.

## Retries at a glance

| Where | Bound |
|---|---|
| Gemini call (`_try_model`) | policy attempts with backoff, cooldown after repeated 429s, fallback model only when not strict |
| OpenAI/DeepSeek call (`_generate_openai`) | 2 or 5 attempts on rate limits; empty-reasoning answers retry one effort lower |
| Tool loop | 5 rounds, 6 probes, 3 tries per request on rate limits or transient errors |
| Invalid scene JSON (`fix_manim_code`) | 2 chained repairs, the second working on the first's output |
| Compile loop (`_generate_and_compile`) | 3 attempts, 1 timeout repair, stops on a repeated error signature, 480 s wall clock, then a deterministic fallback card |

## Quick debugging paths

- **Scene failed:** in `media/jobs/<id>/logs/job.log`, read `tool_loop` (stop reason, rounds, each tool result), then `render_attempt`, then `logs/scene_<n>_error.json`. Rerun a scene's checks offline with `SceneToolbox(work_dir, n, audio_seconds).check_layout(code)`. The work dir needs `visual_primitives.py`.
- **Wrong colours or background:** search the log for `style_enforced` (original to palette swaps per scene).
- **Video too long:** compare `script_length` (planned) with `actual_narration_seconds` (measured TTS).
- **Cost:** `llm_usage` events (with `tool_round` for loop calls), then `job_summary.cost_breakdown`. `cost_complete=false` means a model has no price in `MODEL_PRICING_RATES`.

## Where to verify a change

| Task | Tests to start with |
|---|---|
| Change a model, provider or reasoning setting | [test_strict_model_selection.py](tests/test_strict_model_selection.py), [test_hybrid_model_routing.py](tests/test_hybrid_model_routing.py), [test_llm_service.py](tests/test_llm_service.py) |
| Trace a failed or slow scene | [test_compile_retry_policy.py](tests/test_compile_retry_policy.py), [test_scene_retry.py](tests/test_scene_retry.py), [test_rendering_pipeline_regression.py](tests/test_rendering_pipeline_regression.py) |
| Check narration, timing or assembly | [test_script_duration.py](tests/test_script_duration.py), [test_subtitle_generator.py](tests/test_subtitle_generator.py), [test_video_assembly_performance.py](tests/test_video_assembly_performance.py) |
| Change rendered review | [test_visual_qa.py](tests/test_visual_qa.py). Check the saved footage at the flagged moment and compare any repaired scene against the original. |
| Change tool calling or scene checks | [test_tool_calling.py](tests/test_tool_calling.py) (fake clients and probe), [test_style_enforcer.py](tests/test_style_enforcer.py) |
| Change models, routes or prices | [test_openai_split_routes.py](tests/test_openai_split_routes.py), [test_openai_reasoning_budget.py](tests/test_openai_reasoning_budget.py) |
| Debug progress or playback | Open Studio on the retained job, inspect `GET /api/progress/<job-id>`, and verify playback using the job's reported video URL. Check that completion stops polling. |

Run selected files with `python -m pytest <test-file> -q` from the project environment. Use retained artifacts and mocked providers for regression checks. For changes aimed at visual quality, inspect rendered scenes for recognizable subjects, meaningful transformations, useful visual cues and narration sync.
