# P2L.ai Architecture Guide

This is the starting point for developers changing P2L.ai. It explains module
ownership, the generation flow, and the invariants that should remain true.
Implementation details belong in code and tests; this document answers **where
does a change go?** and **what must it not break?**

## Runtime shape

P2L.ai is a Python/Flask application with a static HTML/CSS/JavaScript frontend.
Generation work runs in background threads and writes isolated artifacts under
`media/jobs/<job_id>/`. The pipeline is asynchronous from the browser's point of
view: create a job, review the script, continue it, then poll its progress.

```mermaid
flowchart LR
    UI["Frontend"] --> HTTP["Flask routes<br/>main.py"]
    HTTP --> ORCH["Job orchestration<br/>video_generator.py"]
    HTTP --> STORE["Job state + manifests<br/>job_store.py"]
    ORCH --> STORE
    ORCH --> ANALYTICS["Measured job analytics<br/>job_analytics.py"]
    ORCH --> SCRIPT["Script<br/>animations.py"]
    ORCH --> BOARD["Storyboard<br/>storyboard.py"]
    ORCH --> TTS["Narration<br/>tts_generator.py"]
    ORCH --> MANIM["Manim generation<br/>manim_generator.py"]
    MANIM --> POLICY["Teaching/timing policy<br/>manim_prompt_policy.py"]
    ORCH --> RENDER["Render and assembly<br/>concat_video.py"]
    ORCH --> QA["Scene and visual QA"]
    SCRIPT & BOARD & MANIM --> LLM["Provider adapter<br/>llm_service.py"]
    RENDER --> MEDIA["Per-job media workspace"]
    TTS --> MEDIA
    QA --> MEDIA
    ANALYTICS --> MEDIA
```

## Read the code in this order

1. `src/main.py` — HTTP interface and request validation.
2. `src/video_generator.py` — pipeline order and job lifecycle.
3. `src/schemas.py` — data contracts crossing generation stages.
4. `src/config.py` — provider/model selection and runtime policy.
5. The stage module relevant to your change (table below).

Do not begin with `video_generator.py` line by line. Find the public workflow or
stage helper first, then follow only the calls involved in the change.

## Module ownership

| Module | Owns | Does not own |
| --- | --- | --- |
| `main.py` | Flask routes, request validation, HTTP responses | generation logic |
| `video_generator.py` | workflow order, concurrency, cache coordination, stage hand-offs | job persistence, analytics aggregation, provider retry details, prompt subject knowledge |
| `job_store.py` | shared in-process job records, status transitions, activity feed, durable manifests | generation workflow |
| `job_analytics.py` | append-only job events, measured usage/cost reports, terminal quality summaries | generation decisions or live job state |
| `animations.py` | script prompt, narration-duration validation and repair | storyboarding or rendering |
| `storyboard.py` | visual plan, continuity, diversity, dimensionality policy | Manim source generation |
| `manim_generator.py` | scene prompt composition, LLM call, source validation and repair | provider selection, rendering subprocesses |
| `manim_prompt_policy.py` | pure core teaching, complexity and elapsed-time rules | LLM calls, schemas, files, rendering |
| `domain_guidance.py` | routed maths/physics/DSA subject guidance | curriculum UI or model selection |
| `learning_profiles.py` | explanation-mode and curriculum overlays | subject-domain routing |
| `llm_service.py` | provider calls, retry/cooldown/fallback mechanics, token usage | choosing the business workflow |
| `config.py` | environment parsing, model roles, Hybrid routing, visual configuration | job state |
| `schemas.py` | Pydantic contracts, parsing, normalization, validation | orchestration |
| `tts_generator.py` | TTS adapters, audio fragments and TTS cache | final video muxing |
| `concat_video.py` | Manim subprocess, scene concatenation, audio/video mux | generated-code policy |
| `ffmpeg_utils.py` | FFmpeg/FFprobe command and validation helpers | workflow decisions |
| `media_paths.py` | safe per-job paths and cache locations | file contents |
| `scene_checks.py` | static checks of generated Manim source | visual frame analysis |
| `visual_qa.py` | rendered-frame heuristics and contact sheets | code validation |
| `visual_ledger.py` | compact cross-scene visual memory | persistent application state |
| `visual_primitives.py` | optional, verified Manim drawing helpers | fixed scene templates |

## Core interfaces

These are the stable seams most callers should use:

- HTTP: routes in `main.py`.
- Job control: `start_video_generation`, `continue_video_generation`,
  `retry_failed_generation`, and `get_job_status` in `video_generator.py`.
- Job state: `jobs`, `update_job_status`, `persist_job_manifest`, and
  `restore_job_from_manifest` in `job_store.py`.
- Job analytics: `write_job_log`, `aggregate_cost_report`, and
  `write_job_summary` in `job_analytics.py`.
- Provider calls: `LLMService.generate(...)` in `llm_service.py`.
- Validated data: models and `parse_*` functions in `schemas.py`.
- Manim generation: `generate_manim_code(...)` and `fix_manim_code(...)` in
  `manim_generator.py`.
- Prompt policy: `build_core_reasoning_contract(...)` and
  `build_motion_contract(...)` in `manim_prompt_policy.py`.

Functions prefixed with `_` are implementation details. Some remain imported by
older tests for compatibility; new application code should not create more
cross-module dependencies on them.

## Job lifecycle

1. `POST /api/generate` validates input and calls `start_video_generation`.
2. The script stage generates and validates narration scenes.
3. The job pauses for the review studio.
4. `POST /api/generate/continue` starts narration, storyboard, Manim generation,
   scene rendering, QA, concatenation, muxing, and final validation.
5. `GET /api/progress/<job_id>` returns a safe snapshot of in-memory job state.
6. Important state is also written atomically to the job manifest for recovery.

## Invariants

Preserve these rules during refactors:

- A job writes only inside its `JobWorkspace`.
- User-facing job snapshots from `job_store.py` never expose private runtime keys,
  provider clients, exceptions, or secrets.
- Analytics from `job_analytics.py` are measured from the job event stream and
  remain best-effort; analytics failure never fails generation.
- Every LLM payload crossing a stage is parsed through `schemas.py`.
- Model IDs and provider selection come from `config.py`, not scattered literals.
- Provider retries/cooldowns belong in `llm_service.py`; callers do not add a
  second retry loop around it.
- Subject guidance is routed per scene. Do not send every maths and physics module
  to every scene.
- Manim prompt policy stays deterministic and free of provider/application imports.
- Rendering and external commands remain bounded by timeouts.
- Failed jobs preserve useful artifacts and finish in an explicit terminal state.
- Cache identity includes every setting that can change observable output.

## Where common changes belong

| Change | Start here | Verify with |
| --- | --- | --- |
| Add an explanation mode | `learning_profiles.py` | `test_explanation_modes.py` |
| Add curriculum/topic support | `schemas.py`, `domain_guidance.py`, `storyboard.py` | A-level/domain-routing tests |
| Change Manim teaching/timing rules | `manim_prompt_policy.py` | prompt-policy/core-prompt tests |
| Change scene-specific prompt composition | `manim_generator.py` | prompt-quality tests |
| Add or route a model | `config.py` | config/strict-selection/Hybrid tests |
| Change retry or fallback behavior | `llm_service.py` | `test_llm_service.py` |
| Change job sequencing or concurrency | `video_generator.py` | job/performance/rendering tests |
| Change job status, recovery, or manifests | `job_store.py` | job-store/job-reliability/API tests |
| Change measured cost or terminal job summaries | `job_analytics.py` | cost-analytics/job-analytics tests |
| Change output paths | `media_paths.py` | `test_media_paths.py`, isolation tests |
| Change Manim rendering commands | `concat_video.py` | compile/retry/timeout tests |
| Change browser behavior | `src/frontend/` | frontend tests plus browser verification |

## Testing locally

The repository uses pytest with `src` on the import path:

```powershell
.venv\Scripts\python.exe -m pytest
```

During a change, run the smallest relevant test file first. Before handoff, run
the broad suite that the local environment supports. Tests do not make paid LLM
or TTS calls; provider boundaries are mocked.

## Refactoring guidance

- Prefer extracting pure policy or validation before moving orchestration code.
- Preserve existing interfaces with compatibility imports when a module moves.
- Avoid introducing pass-through wrapper modules; a new module should hide a
  meaningful responsibility.
- Keep refactors behavior-preserving and separate from feature changes.
- `video_generator.py` is still the largest hotspot. Split it only along tested
  lifecycle seams (scene rendering and finalization), not by moving
  arbitrary groups of functions into generic utility files.
