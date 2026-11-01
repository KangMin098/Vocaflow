# R3.1 — Root review fix (still PREPARED_NOT_EXECUTED)

Root found that in rev1 `waitForSources` awaited `Promise.all(pending)` before its deadline check, and `settleAll` looped on `Promise.all(pending)`. A `response.text()` that never settles hung both forever.

Fix in collector.r3.mjs:
- `waitForSources` no longer awaits in-flight reads. Finished reads add themselves to `scripts`, and every step checks closed/found/deadline first, so it is bounded by `timeoutMs`.
- `settleAll(timeoutMs)` races all pending reads against a timer. At the deadline it returns false with `CAPTURE_SETTLE_TIMEOUT`. Rejections were already handled at the moment each read started (`CAPTURE_BODY_UNAVAILABLE`), so a later rejection cannot leak.

Fix in run.r3.mjs: `settleAll(5000)`. A false result sets `STOPPED_EVIDENCE_REQUIRED_NO_RETRY` with `{phase:'CLOSE', code:'CAPTURE_SETTLE_TIMEOUT'}` and exit 1, so the run never ends as PASS.

Unchanged: source attestation (attestSources), all pins, budgets, approval and wx guards. The R2 folder is byte-identical.

Tests: 14/14 (test.r3.rev2.log). The 3 new tests are deterministic, using an injected clock:
- a never-resolving body: waitForSources returns false at 1000 ms and settleAll returns false at 500 ms, with codes MISSING plus SETTLE_TIMEOUT; no hang, no pass
- a never-resolving body next to a good module: still found within the deadline
- a late rejection inside the deadline: handled as a code, 0 unhandled rejections

NOT_RUN: --execute, any Auth or login, protected routes, RLS, and the real Next chunk timing.
