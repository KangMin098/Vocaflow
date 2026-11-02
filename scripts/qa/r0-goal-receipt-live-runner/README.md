# r0-goal-receipt-live-runner (T-0514) — prepared, NOT executed

Live status: **EXTERNAL_DECISION**. Nothing here has logged in, created a goal or written to any DB.

- `run.mjs` (default `plan`): prints flow, budget and gate; 0 Auth / 0 DB / 0 network / no browser.
- `run.mjs check --before f --after f`: compares operator-taken read-only counts (`../r0-goal-receipt-live/checks.sql` + goal_rows) with the exact budget.
- `run.mjs execute --approved-scope-sha <sha> --article <id> --base-url <scope origin> --preflight <snapshot.json> --live-function-md5 <file>`: the single live entrypoint. Before any credential is read it requires, in order: source pins, `APPROVED` scope with that raw-byte SHA-256 still binding T-0509 eb891646, the exact scope origin, a fresh (<=30 min) read-only preflight snapshot bound to this scope sha and source commit (A/B identity, eligible material, integer before counts, A goal_rows 0), then an exclusive one-use marker `consumed-<scope sha>.json`. Login page / post-login / every navigation must stay on the scope origin. A and B both sign in before any mutation; the user.id from each normal sign-in response must equal the approved A/B id (swap, third user, or missing = STOP_IDENTITY_MISMATCH). Goal confirm is followed by a bounded read-only wait (15 s), never a second click. The result is never a full PASS: submitted args, server goal echo on the same row and total UPDATE budget stay `unverified`; after counts come later via `check`. Shipped status refuses.
- `scope.proposed.json`: proposed extra row — A creates ONE C-RD1 v1 goal on `/library/scripts` (reading_goal_revision +1), then the T-0509 journey. Needs fresh approval; T-0509 zero-goal scope and older grants are not reused.
- Reuses T-0509 `packet.mjs` (checkScope/checkSourcePins/checkBudget/checkIsolation) and T-0506 `collector.mjs` (KNOWN_SQL_ERRORS) unchanged.

Gap (explicit): T-0506 `verifyJourney` consumes server-side RPC events (args incl. p_presented, raw results); a normal-app browser cannot observe those without a new server tap (out of scope). The runner therefore verifies the server side via the read-only after-counts and UI states (attribution, receipt-ready x2, B receipt-not-found), not via verifyJourney.

## T-0517 refresh (candidate T-0513 login)

Pins re-taken at main 81a436ed (no app/reused file changed); the login page is pinned to candidate T-0513 f6896f39 (sha 87b4f722…, not on main). `final_execution_pin` = BLOCKED_SOURCE: execute stops until the accepted T-0513 is on main and re-pinned, with a new scope sha and fresh approval. Auth HTTP budget per account is exact: success = POST token?grant_type=password 1 + GET user 1 (setSession); failure = POST token 1 + POST logout?scope=local 1 (attempt-local cleanup kept; no +0 alternative). Refresh-token calls are counted and reported. Material 267ef969 evidence is from repo migrations and T-0509 observations; the remaining HOLDs are listed in scope.material.hold.
