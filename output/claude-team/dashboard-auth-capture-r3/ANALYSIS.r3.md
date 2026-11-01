# DASHBOARD-AUTH-CAPTURE-PREP-R3 — PREPARED_NOT_EXECUTED

R2 (CLOSED A1/B0/learner0, folder untouched; run.mjs 0835b478…, scope.json 79fb4008…) is not passed and its grant/marker are not reusable.

## R2 failure, reproduced without Auth
- `login()` awaited `Promise.all(pendingScripts)` right after `load`. The dashboard client chunk arrives later, so attestation ran without it (test: "R2 재현").
- `response.text()` promises were not settled. A body still in flight at `browser.close()` rejected with nothing handling it.

## R3 candidate (run.r3.mjs + collector.r3.mjs + scope.r3.json)
1. Order: normal A login → dashboard `load` → recent section auth-ready (`[data-auth]` hidden, no `role`) → `waitForSources` (RecentActivity.tsx and use-story-auth-guard.ts sourcesContent, 30 s) → exact server+client compiled-source attestation → only then B.
2. Missing within the budget → `DASHBOARD_CLIENT_MODULE_MISSING`. Content differs → `SERVED_SOURCE_STALE`. No server map → `SERVER_SOURCE_MISSING`. Every one of these stops before B with `STOPPED_EVIDENCE_REQUIRED_NO_RETRY`.
3. Every capture read settles immediately (a rejection becomes the code `CAPTURE_BODY_UNAVAILABLE`). Bodies arriving after close are dropped (`CAPTURE_AFTER_CLOSE_IGNORED`). Closing order is collectors.close → browser.close → settleAll → save. A process `unhandledRejection` is recorded as a stop, never a silent PASS.
4. Diagnostics hold `{phase, code}` from closed sets only. No error text, URL, response body or credential is recorded.
5. Unchanged:
   - dev project and QA identity/cohort checks
   - main branch, HEAD and source pins (all 19 pins match main fee32907d), plus a collector pin
   - fresh context, password grant only, A:1/B:1 budget
   - no refresh/logout/revoke/session reuse, learner writes 0
   - exact new approval (script, scope and collector SHA) and a wx one-shot marker `execution-used.r3.json` / `result.r3.json`
   - no caller-confirmation booleans

## Verification (no Auth, no --execute, no protected routes)
- `node --test collector.r3.test.mjs`: 11/11 pass (test.r3.log). It covers the delayed module, late, missing and stale modules, a response resolving or rejecting after close, a real chromium run with the actual collector against a local 127.0.0.1 synthetic server, the static budget/approval/order contract, and the R2 hashes unchanged.
- `node run.r3.mjs` (no --execute): PREPARED_NOT_EXECUTED (prepared.r3.json). It reads only presence of private config and pins.

SHA256 run.r3.mjs / collector.r3.mjs / scope.r3.json: 10e1cc80dc010e5f21b8788f6fb9bd5f4de27f6d5e58e364f15a822795b2147a 5327813a58528f6968a84bfc5e2a3011ac80b4805cfcaa339106a3f838d76037 53f96ce7c63febdf26098f297c888cb492a16309cea102e9cd28ecb1d03e3def 

NOT_RUN: any real login or Auth, the authenticated dashboard, RLS reads, and the actual Next dev chunk timing. A new exact approval is needed after review.
