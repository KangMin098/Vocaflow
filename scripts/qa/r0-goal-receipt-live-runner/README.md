# r0-goal-receipt-live-runner (T-0514) — prepared, NOT executed

Live status: **EXTERNAL_DECISION**. Nothing here has logged in, created a goal or written to any DB.

- `run.mjs` (default `plan`): prints flow, budget and gate; 0 Auth / 0 DB / 0 network / no browser.
- `run.mjs check --before f --after f`: compares operator-taken read-only counts (`../r0-goal-receipt-live/checks.sql` + goal_rows) with the exact budget.
- `run.mjs execute --approved-scope-sha <sha> --article <id> --live-function-md5 <file>`: the single live entrypoint. Refuses unless all source pins match and `scope.proposed.json` is `APPROVED` with that raw-byte SHA-256 and still binds T-0509 scope eb891646. Shipped status refuses.
- `scope.proposed.json`: proposed extra row — A creates ONE C-RD1 v1 goal on `/library/scripts` (reading_goal_revision +1), then the T-0509 journey. Needs fresh approval; T-0509 zero-goal scope and older grants are not reused.
- Reuses T-0509 `packet.mjs` (checkScope/checkSourcePins/checkBudget/checkIsolation) and T-0506 `collector.mjs` (KNOWN_SQL_ERRORS) unchanged.

Gap (explicit): T-0506 `verifyJourney` consumes server-side RPC events (args incl. p_presented, raw results); a normal-app browser cannot observe those without a new server tap (out of scope). The runner therefore verifies the server side via the read-only after-counts and UI states (attribution, receipt-ready x2, B receipt-not-found), not via verifyJourney.
