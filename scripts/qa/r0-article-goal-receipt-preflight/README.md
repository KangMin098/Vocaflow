# r0-article-goal-receipt-preflight (T-0506 · CORE3-OFFLINE-PREFLIGHT-20261102 v1)

File-only preparation for the journey **selected goal/revision → one goal-bound submit → `attempt_id == receipt.attemptId` → read by that same id → repeated read with 0 writes**.

This is not live QA. It makes no network, Auth or DB call, has no execute mode, and uses no credentials. A synthetic verdict is not UI evidence, rights approval, an independent performance result or a learning-effect PASS.

| File | Role |
|---|---|
| `lib/pins.mjs` | pins: `INTERFACE.md` sha256 247fdc0e… at SQL f62b8037; `proposal.sql` sha256 3a920eda…; **app pin = T-0503 frozen commit 5082d627 (9 source files, hashes from `git show`)**; guards.mjs sha256 56be0476… |
| `lib/preflight.mjs` | `checkSources`: any missing, unfrozen or mismatched pin gives `BLOCKED_SOURCE` |
| `lib/collector.mjs` | `verifyJourney(events)`: judges synthetic or recorded events only |
| `preflight.mjs` | CLI. Exit 0 = pinned and OK, 2 = BLOCKED_SOURCE, 1 = journey not OK. Output is scrubbed by the pinned guards helpers |
| `preflight.test.mjs` | `node --test scripts/qa/r0-article-goal-receipt-preflight/preflight.test.mjs` |

Reused from `reading-goal-live-qa/preparation/lib/guards.mjs`: only the pure `sha256`, `canonical`, `scrubString` and `containsSecretLike`. They are loaded only after an exact sha256 byte check. The old runner, driver, Auth/server starter, source pins and consumed budget are NOT imported.

Verdicts:
- `SYNTHETIC_JOURNEY_OK`
- `REJECTED_KNOWN_SQL`: one of the interface's declared errors
- `UNKNOWN_OUTCOME`: a transport-unknown result or an unrecognised error. It never passes, and any follow-up call after it is flagged.
- `MISSING_RPC`
- `FAIL`

Rejected:
- mismatched or foreign ids
- a guessed read id
- an invented answer index on a correct answer
- a retry or second submit
- an unbound fallback
- an alternate goal or revision
- a read that writes
- inexact `ready` keys
- a wrong 1..5 → 0..4 conversion

## Future live write categories (proposal only, not an approval; no numeric grant implied)

The submit is expected to change:
- `csat_item_attempts`: INSERT 1, the existing attempt
- `csat_item_attempts`: UPDATE of goal_id and goal_revision on that same attempt (T-0424)
- `article_practice_receipt`: INSERT 1, private (T-0502)

Reads write 0. Login, session and audit effects (Supabase Auth sessions, refresh tokens and audit log) are separate. They must be enumerated in the reviewed live QA/Auth scope.

Before any live run, an eligible article copy and goal must be found by an actual preflight, and other writes must be checked rather than assumed zero. The external gates for real execution only (not for this preparation) are:
- T-0424 SQL apply
- Core2 SQL apply
- a reviewed exact live QA/Auth scope
- (T-0503 app freeze: done at 5082d627 and pinned here)
