<!-- scripts/db/r0-reading-goal-continuity/README.md -->
# R0 reading goal continuity — scope B SQL proposal (T-0380)

PROPOSAL ONLY. Not applied to any database. No MCP SQL and no Auth were used. The exact SQL needs Root review and then explicit user approval before the single DB writer applies it to dev.

| File | Role |
|---|---|
| `proposal.sql` | Exact proposed DDL + RPCs (full text; SHA-256 in `output/claude-team/r0-reading-goal-sql-proposal/sha256.txt`) |
| `rollback.sql` | Non-destructive withdrawal: revoke the writer first, then reads. No row, table or function is dropped |
| `verify-isolated.test.mjs` | Isolated in-memory PGlite tests, synthetic users only (`node --test …`; `R0_GOAL_PROPOSAL=<path>` runs a mutant) |

## Names

All new names are **PROPOSED**: table `public.reading_goal_revision`; functions `reading_goal_append_only()` (trigger), `reading_goal_revision_json(reading_goal_revision)`, `reading_goal_append(uuid, text, uuid, integer, text, integer)`, `reading_goal_load()`, `reading_goal_status_by_request_key(uuid)`. A migration file name such as `supabase/migrations/<ts>_r0_reading_goal_revision.sql` would be created only at apply time.

## Existing dependencies — what was verified, read-only, in this repository

| Dependency | Status | Evidence |
|---|---|---|
| `auth.users(id)`, `auth.uid()` | VERIFIED in repo migrations; live DB state UNKNOWN | used the same way by `20261010180218_map_v4_plan.sql` (FK `on delete cascade`, RLS `(select auth.uid())`) |
| roles `anon` / `authenticated` / `service_role` | VERIFIED in repo usage; live ACL UNKNOWN | the same file's revoke/grant lines |
| Supabase default privileges grant new tables and functions to all three roles | ASSUMED (documented in `20261008190000_learning_records_append_only.sql` §F7-1); the proposal revokes explicitly so it holds either way | — |
| append-only trigger idiom, own-select RLS, `(user, client_key)` uniqueness, per-user advisory xact lock, `search_path = public, pg_temp` | VERIFIED pattern source `map_v4_plan` + `20261010180916_map_v4_append_only_search_path` | not modified, not referenced at runtime |
| `gen_random_uuid()`, `hashtext()`, `pg_advisory_xact_lock()` | core PostgreSQL ≥13; live server version UNKNOWN | — |
| name availability of the proposed objects in the live DB | UNKNOWN — the applier must check `to_regclass` / `to_regprocedure` = null first | `grep` finds no `reading_goal` in `supabase/migrations` or `docs/DB_SCHEMA.md` |

Not used and not touched: `user_profiles.learning_goal`, U02 target goals, `study_plan_items`, `csat_map_goal*`, PLAN, FSRS, scores and learning records. No row is copied from them.

## Behavior

- **Ledger.** One row per action: create, pause or resume. Each row holds the server-assigned `goal_id` and `revision` (1..n), `previous_revision`, template `C-RD1` version 1, `action`, `lifecycle` after the action, server `recorded_at`, and the client `request_key`.
  - CHECK constraints enforce the revision chain and the lifecycle/action pairing.
  - There is no free text, score or profile data.
- **Append.** `reading_goal_append` is SECURITY DEFINER and takes no user argument; the user is `auth.uid()`.
  1. No user → `signed_out`.
  2. Malformed request → `invalid`.
  3. A per-user advisory lock serializes the rest.
  4. If the same `request_key` already exists:
     - identical body (action, template, version, and for pause/resume also goal and expected previous revision) → `replayed` with the original row;
     - any other body → `conflict` with the latest own revision of that goal.
  5. `create` when the user already has a goal for the same template and version → `conflict` with that goal's latest revision.
  6. pause/resume on a goal that is not the caller's → `invalid`, and its existence is not revealed.
  7. A stale `expectedPreviousRevision` → `conflict` with the current latest.
  8. An illegal transition (pause a paused goal, resume an active one) → `invalid`.
  9. Otherwise one row is inserted and the result is `appended`.
- **Read.** `reading_goal_load` and `reading_goal_status_by_request_key` are SECURITY INVOKER, so they go through RLS and an explicit `user_id = auth.uid()`. They return only the caller's own rows.
- **Privileges.**
  - Table: no INSERT/UPDATE/DELETE/TRUNCATE for `anon`, `authenticated` or `service_role`; only `authenticated` has SELECT, under RLS.
  - Functions: EXECUTE for `authenticated` only. There is no `service_role` writer.
  - UPDATE and DELETE are refused by the trigger, even for the owner. The only exception is an `auth.users` cascade when an account is deleted.

## SQL response → agreed type boundary (`apps/web/src/lib/learner/reading-goals/types.ts`, owner T-0379)

| SQL jsonb | Type |
|---|---|
| `reading_goal_revision_json(row)` = `{goalId, revision, previousRevision, templateId, templateVersion, action, lifecycle, recordedAt, requestKey}` | `ReadingGoalRevision`. `recordedAt` is UTC `YYYY-MM-DDTHH:MM:SS.mmmZ`; uuids are lowercase text |
| `reading_goal_append` → `{status:'appended'\|'replayed', revision}` / `{status:'conflict', current}` / `{status:'invalid'}` / `{status:'signed_out'}` | `ReadingGoalAppendResult`. `unconfirmed` is never produced by SQL; the repository produces it for transport errors or unreadable responses |
| `reading_goal_status_by_request_key` → `{status:'found', revision}` / `{status:'absent'}` / `{status:'signed_out'}` | `ReadingGoalKeyStatus`. `unavailable` is repository-side |
| `reading_goal_load` → `{state:'own', ownerId, goals, history}` / `{state:'signed_out'}` | `ReadingGoalLoad`. `goals` holds the latest revision per goal, ordered by goalId; `history` holds every revision, ordered by goalId then revision. `unavailable` is repository-side |

**Seam: no field change required.** Two behaviors A's controller should know:
- a foreign or unknown `goalId` is `invalid`, not `conflict`;
- a second `create` for the same template and version is `conflict` carrying the existing goal.

## Repository implementation plan (after Root acceptance and the user's apply approval; not started)

1. **Server-only module.** Add `apps/web/src/lib/learner/reading-goals/repository.server.ts`, which implements `ReadingGoalPort` over the request's own Supabase server client (`createClient()` from `@/lib/supabase/server`, user session).
   - Never use the service role.
   - Never send a userId; the RPCs derive the user.
2. **append(req).** Validate locally with A's validator.
   - Call `rpc('reading_goal_append', {p_request_key, p_action, p_goal_id, p_expected_previous_revision, p_template_id, p_template_version})`.
   - Parse the jsonb strictly, using exact keys and value domains, against `ReadingGoalAppendResult`.
   - A transport error, a thrown error or an unparseable body → `{status:'unconfirmed'}`. Never retry automatically and never generate a new key.
3. **statusByRequestKey(k).** Call the RPC.
   - A strict parse gives `found`, `absent` or `signed_out`.
   - An error or a malformed body → `unavailable`.
4. **load().** Call `reading_goal_load`.
   - A strict parse gives `own` or `signed_out`.
   - Error or malformed → `unavailable`, never an empty list.
   - The controller must also check that the returned `ownerId` equals the current session owner.
5. **Tests.**
   - Unit-test the strict parsers with fixtures generated from this proposal's PGlite outputs. Do not hand-write mocks.
   - After apply, run a real own-session smoke test: create, replay, conflict, pause, resume, history, and foreign-account denial, using approved development accounts only.
6. **Wiring.** Wire into `ScriptsBrowser` / `page.tsx` only after steps 1–5. That is a separate composer step, not part of this task.

## Not run / limits

- No live DB, PostgREST, real Auth or RLS, and no multi-connection advisory-lock contention; PGlite is single-connection.
- The proposal's behavior is proven only on the synthetic bootstrap described in the test header.
- No apply, no rights decision, no learner-effect claim.
