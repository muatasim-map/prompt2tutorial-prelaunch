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

TerraGem and SolGem use Gemini for script and storyboard and the chosen OpenAI route for Manim authoring and repair. Rendered-frame checks currently use programmatic QA. Confirm the effective model per stage from job records before evaluating a hybrid.

## Artifacts, caches and recovery

[src/media_paths.py](src/media_paths.py) defines `JobWorkspace` and cache paths. For a retained job, look under `media/jobs/<job-id>/` for the manifest, storyboard, code, narration, scene renders, QA artifacts and final output. [src/job_store.py](src/job_store.py) persists and restores job records. [src/cache_keys.py](src/cache_keys.py) defines script and scene cache identities. [src/job_analytics.py](src/job_analytics.py) aggregates job evidence.

Start recovery investigations at `retry_failed_generation` or `retry_scene_generation` in [src/video_generator.py](src/video_generator.py). Check whether the retry reused the approved script, narration, storyboard and successful sibling scenes. Compare the selected route, recorded stage and failure against the actual saved output.

## Where to verify a change

| Task | Tests to start with |
|---|---|
| Change a model, provider or reasoning setting | [test_strict_model_selection.py](tests/test_strict_model_selection.py), [test_hybrid_model_routing.py](tests/test_hybrid_model_routing.py), [test_llm_service.py](tests/test_llm_service.py) |
| Trace a failed or slow scene | [test_compile_retry_policy.py](tests/test_compile_retry_policy.py), [test_scene_retry.py](tests/test_scene_retry.py), [test_rendering_pipeline_regression.py](tests/test_rendering_pipeline_regression.py) |
| Check narration, timing or assembly | [test_script_duration.py](tests/test_script_duration.py), [test_subtitle_generator.py](tests/test_subtitle_generator.py), [test_video_assembly_performance.py](tests/test_video_assembly_performance.py) |
| Change rendered review | [test_visual_qa.py](tests/test_visual_qa.py). Check the saved footage at the flagged moment and compare any repaired scene against the original. |
| Debug progress or playback | Open Studio on the retained job, inspect `GET /api/progress/<job-id>`, and verify playback using the job's reported video URL. Check that completion stops polling. |

Run selected files with `python -m pytest <test-file> -q` from the project environment. Use retained artifacts and mocked providers for regression checks. For changes aimed at visual quality, inspect rendered scenes for recognizable subjects, meaningful transformations, useful visual cues and narration sync.
