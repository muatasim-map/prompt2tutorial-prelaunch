# P2L.ai Evaluation Framework

This framework separates measurable pipeline health from judgments that require
understanding the lesson. It is designed for prompt, model, and Hybrid Mode
comparisons without changing production APIs.

## Evaluation layers

1. **Contract checks** verify schemas, routing, language, prompt requirements,
   duration configuration, and supported rendering APIs.
2. **Offline job scoring** uses measured job summaries to score duration accuracy,
   render reliability, visual-health flags, and generation efficiency.
3. **Human review** scores factual accuracy, pedagogical clarity, visible evidence,
   visual composition, narration naturalness, and audio/visual synchronization.
4. **LLM-as-judge** may later assist with script and storyboard comparisons, but
   cannot replace rendered-video inspection or subject-expert review.

## Benchmark protocol

- Run every case in `evals/benchmark_cases.json` with the baseline and candidate.
- Keep provider, model, duration, language, cache mode, and render quality fixed.
- Bypass generation caches for comparative runs; retain artifacts for inspection.
- Record model calls, input/output tokens, wall time, compile time, retries,
  fallbacks, duration, QA flags, and final output path.
- Compare paired runs by case. A global average must never hide a critical factual,
  rendering, language, or fallback failure.

## Human rubric

Score each dimension from 1 to 5 and provide one evidence-based note:

| Dimension | 1 | 3 | 5 |
|---|---|---|---|
| Factual accuracy | Materially wrong | Mostly correct, minor issue | Correct and internally consistent |
| Teaching evidence | Mostly labels or claims | Some claims are visualized | Every key claim has visible evidence |
| Representation fitness | Misleading or decorative | Understandable | Best-fit representation exposes the insight |
| Continuity | Slideshow/reset behavior | Some carried objects | Important objects transform coherently |
| Composition/readability | Clipped, crowded, tiny | Usable | Clear hierarchy and safe readable layout |
| Motion/pacing | Frozen or frantic | Uneven but understandable | Every beat is purposeful and well timed |
| Narration quality | Robotic or inappropriate register | Clear | Natural human-tutor delivery |
| Audio/visual sync | Distracting drift | Minor drift | Claims align with visible changes |

Any factual error, invalid scientific model, unreadable primary visual, missing
audio, generic fallback, or wrong-language output is also recorded as a critical
failure regardless of the average score.

## Regression policy

- No critical failure may be introduced.
- No scored technical dimension may drop by more than five points by default.
- Quality improvements should not increase median wall time by more than 15%
  unless the tradeoff is explicitly accepted.
- Compare at least three repeated runs before attributing stochastic differences
  to a prompt or model change.
- Store baselines as measured artifacts; never fabricate or backfill scores.
