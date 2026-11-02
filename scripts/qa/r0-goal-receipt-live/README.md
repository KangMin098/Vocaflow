# r0-goal-receipt-live: PROPOSED live QA packet (T-0509 · CORE3-LIVE-QA-PACKET-PREP-20261102 v1)

**Status: `BLOCKED_MISSING_FIXTURE`.** Preparation only; this is not an approval and not an authority file.

What is missing: account A, an existing synthetic QA learner, has **no active C-RD1 v1 reading goal** (0 goal rows, read-only SELECT 2026-11-02). The scenario needs A to explicitly choose an *existing* goal. This packet does not create one; that would be a separate, separately approved write.

Nothing here logs in, opens a browser, calls the network or writes to the DB. A live run requires all of the following:
- the T-0503 controlled tests pass at the pinned blobs;
- Root accepts this packet;
- the missing fixture is resolved through its own approval;
- a fresh exact user approval is bound to the final commit and the sha256 of `scope.proposed.json`, through the existing central approval / one-use safeguards.

| File | Role |
|---|---|
| `scope.proposed.json` | scenario, accounts, material, write categories and upper bounds, Auth/analytics effects, stops, preconditions |
| `source-pins.json` | sha256 of `git show 6d0c748a:<path>` for the app path, the applied SQL, the T-0503 controlled tests and the reused T-0506 collector, plus live function-definition md5s |
| `fixtures.observed.json` | the read-only dev inspection (accounts by config key only, the eligible reviewed material, triggers, function write targets) |
| `checks.sql` | read-only before/after SELECTs (counts per account, the new attempt and receipt by id, definition md5s) |
| `lib/packet.mjs` | pure stop logic. It reuses the T-0506 `verifyJourney` and the pinned guards helpers (via the T-0506 `loadGuards` byte check) |
| `packet.test.mjs` | `node --test scripts/qa/r0-goal-receipt-live/packet.test.mjs`. No network |

Write upper bounds are derived from the live definitions and triggers:

| Account | Writes |
|---|---|
| A | `csat_item_attempts` INSERT ≤ 1 · UPDATE (goal attach) of that same row ≤ 1 · `article_practice_receipt` INSERT ≤ 1 |
| A and B | 0 to every other app table |

Auth effects: 2 sign-ins (sessions, refresh tokens, audit, last_sign_in_at). Refresh-token growth is counted, not assumed to be zero.

Analytics: `/api/analytics/event` is blocked, with a target of 0 rows. If it is not blocked, the bounds are A ≤ 3 and B ≤ 1 `screen_viewed` rows, and any observed row is a finding.

Any stop is terminal: there is no retry, no unbound fallback and no alternate goal.
