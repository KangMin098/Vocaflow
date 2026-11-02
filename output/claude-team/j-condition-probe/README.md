# J-EXISTING-CONDITION-PROBE (T-0428) — DRAFT offline instrument

Status: DRAFT, not an approved study. No data was collected (NOT_RUN). No recruitment, consent, execution, publication or efficacy claim.

- `probe.json` — 2026#34 closed-choice probe for the `cannot be` negation scope (USABILITY_PLAN §4 조건 이해, 3 options). `front` = participant-facing; `review` = review-only key/rationale/source-unit links (analysis v5 m1/m2, principle).
- `observer-instrument.json` — neutral closed-field record sheet for the plan's 5 tasks, non-scoring conditions, invalid-help rules. `records` is empty.
- `validate.mjs` — checks input SHA-256s, snapshot/analysis bindings, key/alternative structure, and that the front has no key/rationale/source text. `node validate.mjs`; results in `validate.exit` / `validate.log`.

Remaining before any use: an independent semantic review of the key (USABILITY_PLAN §6 item 1). This task does not decide sample size, intervals or thresholds, and adds no recruitment or consent process.
