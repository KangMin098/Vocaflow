# R0 practice → selected goal revision binding: PROPOSAL (T-0424 · G1 R0-GOAL-ATTEMPT-PREP-20261102)

> **APPLIED 2026-11-02** to dev as migration **`20261102131541` `r0_practice_goal_binding_t0424`** (user-approved; proposal.sql sha256 `7774980b…` lines 42–150, begin/commit wrapper omitted). Repo copy: `supabase/migrations/20261102131541_r0_practice_goal_binding_t0424.sql`, byte-identical to the ledger statement (T-0507). Do not re-run. The status text below is the historical preparation record.

Status: preparation only. **Not applied** anywhere. No migration file, app code or generated types change. Root review and explicit
user approval of the exact `proposal.sql` SHA-256 come before any shared apply or app integration. This does not activate
the "new attempt to selected goal revision" product feature.

| File | Role |
|---|---|
| `proposal.sql` | additive columns + guard trigger + opt-in RPC `submit_article_practice_with_goal` (PROPOSAL name) |
| `withdraw.sql` | non-deleting access withdrawal (REVOKE only) |
| `verify-isolated.test.mjs` | synthetic isolated PGlite proof (T-0380/T-0370 harness pattern) |
| `evidence/` | literal test output, exit files, mutation diffs/outputs |

## API contract (proposed)

`submit_article_practice_with_goal(p_article_id uuid, p_text_id uuid, p_item_id uuid, p_choice int, p_goal_id uuid, p_goal_revision int) → jsonb`

- Caller: `authenticated` only (no anon, service_role, public). Security definer, `search_path = public, pg_temp`. Owner is `auth.uid()`; never an argument.
- Precondition is an explicit learner selection of a stored goal **before** submission. The client never picks the latest goal on its own; with no selection it keeps calling the unchanged 4-arg `submit_article_practice` (unbound, same behavior).
- Order inside one transaction:
  1. signed in, goal args present;
  2. `pg_advisory_xact_lock(hashtext('reading_goal:' || uid))`, the same key as `reading_goal_append`;
  3. the chosen goal's latest own revision is C-RD1 v1, equals `p_goal_revision`, and is `active`;
  4. delegate to the unchanged `submit_article_practice` (all its checks, then `grade_dcp_item`, one attempt insert);
  5. attach `(goal_id, goal_revision)` to exactly that returned attempt, but only if it is this caller's, for this item, still unbound, and inserted by the current transaction (`xmin`).
- Success: the unchanged grade JSON plus `goal: {goalId, revision}`.
- Errors are raised, and the whole call rolls back, so no attempt row is left:
  - `Forbidden`
  - `Bad request`
  - `Goal not available`: absent, foreign or other template. Same message for each, so existence is not revealed.
  - `Goal revision stale`
  - `Goal not active`
  - `Grade receipt invalid`
  - every existing `submit_article_practice` / `grade_dcp_item` error.

  The client must not retry unbound or with another goal or revision. It asks the learner for a fresh selection.
- Repeat semantics: append-per-call, like the existing RPC. Each successful call adds one bound attempt. There is no exactly-once and no idempotency key. After a transport-uncertain result, do not guess or re-attribute rows.
- Meaning: "submitted while this goal revision was selected". It is **not** goal attainment and not an independent performance measure.

## Data / constraint impact

- `csat_item_attempts`:
  - `+ goal_id uuid NULL`, `+ goal_revision integer NULL`. No default, so the change is catalog-only with no rewrite. Existing rows stay NULL and are never back-filled.
  - `csat_item_attempts_goal_pair` CHECK: both NULL or both set.
  - `csat_item_attempts_goal_revision_fkey`: (goal_id, goal_revision) → `reading_goal_revision(goal_id, revision)` (existing unique), **ON DELETE/UPDATE NO ACTION**. No CASCADE, no SET NULL.
- Owner equality is enforced by trigger `csat_item_attempts_goal_guard`, not by the FK, because `reading_goal_revision` is not changed.
  - API roles can never set or change the pair, by INSERT or UPDATE. This is needed because the existing `cia_owner` policy is FOR ALL and `authenticated` holds UPDATE (dev read 2026-11-02).
  - Definer code may set it once, from NULL, and only to a same-user revision.
  - A bound row can never change `user_id`. This check runs before the unchanged-pair return, so it also covers BYPASSRLS service_role and definer code (F01).
- Deletes:
  - Account deletion cascades attempts and revisions in the same statement, so NO ACTION passes.
  - Revision rows have no other delete path (append-only trigger).
  - Owner DELETE of own attempt rows is unchanged.
- Untouched: the 4-arg RPC, `grade_dcp_item`, all `reading_goal_*` functions and the table, `item_role` / `error_cause` / `text_id`, U02 PLAN, app, types, migrations. No new table, token or engine.

## Withdrawal (`withdraw.sql`)

`REVOKE ALL` on the wrapper from public/anon/authenticated/service_role. Rows, columns, constraints, existing bindings and the guard stay. No DROP, TRUNCATE, DELETE or UPDATE. The 4-arg path keeps working (tested T10). Columns and the trigger are removed only by a separate, explicitly approved destructive change, which is out of scope.

## Current DB definition (read-only, existing Supabase MCP `execute_sql` SELECT, 2026-11-02)

- `csat_item_attempts` columns: id, user_id, question_id, text_id, is_correct, error_cause, item_role, responded_at, dcp_item_id. There are no goal columns and no triggers.
- Policy `cia_owner` is `*`; `authenticated` has UPDATE.
- `reading_goal_revision` exists.
- `submit_article_practice_with_goal` does not exist.
- Live definition md5s: `submit_article_practice` 7c3da1d5…, `grade_dcp_item` ad87205a…, `reading_goal_append` f58a25c1…. These were not compared byte-wise to the repo migrations; the harness uses the repo migration bytes.

## Proof (isolated PGlite, synthetic) and limits

`node --test scripts/db/r0-practice-goal-binding/verify-isolated.test.mjs`

What is applied:
- Real migration bytes: `20261101235535_r0_reading_goal_revision.sql` and `20261027201103_r0_submit_article_practice.sql`.
- Stubs: `grade_dcp_item`, getter, content, tables.

Tests:

| Test | Covers |
|---|---|
| T01 | shape, grants, FK actions, lock key |
| T02 | unbound legacy |
| T03 | bound |
| T04 | repeated calls |
| T05 | cross-owner |
| T06 | paused / revised |
| T07 | grade and attach rollback |
| T08 | no retroactive or API binding |
| T09 | fail closed |
| T10 | withdrawal |
| T11 | account cascade |
| T12 | a bound row cannot change owner, even through BYPASSRLS service_role or definer code (F01) |

Mutations (each must fail): no lifecycle check, no guard trigger, no `xmin` attach check, no advisory lock.

NOT_RUN / not proven:
- real two-connection lock contention;
- the real `grade_dcp_item`, getter and production RLS/ACL;
- PostgREST exposure;
- any shared or remote DB.
