# r0 article-practice feedback receipt — PROPOSAL (T-0502 · CORE-LEARNING-FIRST-20261102 v1 Core 2)

> **APPLIED 2026-11-02** to dev as migration **`20261102131644` `r0_article_feedback_receipt_t0502`** (user-approved; proposal.sql sha256 `3a920eda…` lines 29–243, begin/commit wrapper omitted; after T-0424 `20261102131541`). Repo copy: `supabase/migrations/20261102131644_r0_article_feedback_receipt_t0502.sql`, byte-identical to the ledger statement (T-0507). Do not re-run. The status text below is the historical preparation record.

Status: preparation only. **Not applied anywhere.** No migration file, grant, app code or generated type changes.
Root review and the user's explicit approval of the exact `proposal.sql` SHA-256 come first; only then can a shared apply happen.
After that, the app (T-0503) switches to the receipted RPCs.

| File | Role |
|---|---|
| `INTERFACE.md` | frozen capture/read contract for the app writer (frozen at 1b578caf) |
| `proposal.sql` | private immutable receipt table + capture RPCs (unbound / selected goal) + read RPC |
| `withdraw.sql` | non-deleting access withdrawal (REVOKE only) |
| `verify-isolated.test.mjs` | isolated PGlite proof (T-0424 harness pattern), synthetic data |
| `mutations/` | mutated proposal copies; each must make the suite fail |
| `evidence/` | literal test logs and exit files |

## Declared effects of `proposal.sql`

- **New table `public.article_practice_receipt`.**
  - PK = `attempt_id`, which is an FK to the EXISTING `csat_item_attempts(id)` with **ON DELETE CASCADE**.
  - `user_id` is an FK to `auth.users` with ON DELETE CASCADE.
  - There is no FK to items, articles or texts: history survives later content edits or removal. Instead, the read RPC re-checks *current* article rights.
- **Deletion paths.**
  - An owner deleting their attempt (`cia_owner` FOR ALL) removes its receipt.
  - Account deletion removes it through both cascade paths.
  - Nothing else deletes receipts.
- **Privileges.**
  - RLS is ENABLED with **no policy**.
  - ALL table privileges are revoked from public, anon, authenticated and service_role. Without the explicit REVOKE, Supabase default privileges would grant them.
  - This means there is no raw PostgREST SELECT, INSERT, UPDATE or DELETE. Receipts are readable only through `get_article_practice_receipt`, which checks owner and rights first.
  - Adding columns to the owner-readable attempts table was rejected for exactly this reason: it would bypass rights withdrawal.
- **Immutability.** The `article_practice_receipt_immutable` BEFORE UPDATE trigger raises for every role, including definer code and the table owner.
- **Functions.**
  - Capture RPCs `submit_article_practice_receipted` and `submit_article_practice_with_goal_receipted`, plus the read RPC `get_article_practice_receipt`: SECURITY DEFINER, `search_path = public, pg_temp`, EXECUTE for **authenticated only**.
  - Helpers `article_practice_receipt_presentation` and `article_practice_receipt_capture`, and the trigger function: no EXECUTE for any API role.
- **Unchanged.**
  - Existing objects: `submit_article_practice`, `grade_dcp_item`, `article_practice_items`, `csat_item_attempts` (no column, policy or trigger) and the T-0424 wrapper. They are only called.
  - Legacy callers keep working, with no receipt; tested in T05 and T16.
- **Dependency.** The goal variant calls T-0424's PROPOSED `submit_article_practice_with_goal`, so T-0424's proposal must be applied first, or that one RPC fails at call time.
- **Data.**
  - It creates an empty table. No backfill: old attempts read as `legacy_summary`.
  - Captured fields: server `now()`, server-loaded public presentation as shown and graded, submitted choice (0-based), correctness, the EXACT returned `answer_key`, the returned answer index (only if returned), returned explanation fields (independently), private sha256 of presentation and key (never projected), and an opaque per-receipt `feedback_revision_id`.
  - There is no public hash of the answer domain and no client-supplied key.

## Capture order (one transaction; any error rolls back the new attempt and the receipt)

1. Signed in and not suspended or deleted. Args present. Choice 1..5. Errors and order match `submit_article_practice`.
2. Take the `FOR SHARE` locks on the item and article rows (the same locks the submit path takes, held to commit). Re-read the presentation from `article_practice_items`. If it is not equal to `p_presented`, raise **`Presentation changed`** before grading.
3. Delegate to the unchanged `submit_article_practice`, or `submit_article_practice_with_goal`. Exactly one `grade_dcp_item` runs and exactly one attempt is inserted; nothing is graded twice.
4. Bind exactly that attempt: this caller, this item, same correctness, attempt `text_id` = the article id, and **inserted by the current transaction** (`xmin`). Otherwise raise `Receipt capture failed`.
   - On F5: `grade_dcp_item` writes `csat_item_attempts.text_id = csat_dcp_items.ref_id`, which is the ARTICLE id, not `texts.id`. So the binding is `c.text_id is not distinct from p_article_id`. A literal `c.text_id = p_text_id` would reject every legitimate capture.
5. Insert the one receipt. The PK prevents a second receipt or an overwrite. Return the unchanged grade JSON plus `receipt.attemptId`.

## Withdrawal (`withdraw.sql`)

`REVOKE ALL` on the two capture RPCs and the read RPC. No DROP, TRUNCATE, DELETE or UPDATE: the table, rows, trigger and functions stay. The legacy 4-arg path keeps working (T16). Removing objects or rows is a separate destructive change that needs explicit approval.

## Proof (isolated PGlite, synthetic): `node --test scripts/db/r0-article-feedback-receipt/verify-isolated.test.mjs`

Applied unchanged: the real migration bytes `20261101235535_r0_reading_goal_revision.sql` and `20261027201103_r0_submit_article_practice.sql`, plus T-0424 `proposal.sql`.
Stubs: auth, roles and default privileges, tables, getter (production projection and conditions, without the reviewed-hash list), and a `grade_dcp_item` stub that follows the production choice return rule.

| Test | Contract counterexample |
|---|---|
| T01 | private table, cascade FKs, EXECUTE matrix, read RPC STABLE, no zero-arg "latest" accessor |
| T02 | no answer or explanation before legitimate grading; rejected submit leaves 0 rows |
| T03 | wrong answer: exactly 12 `ready` keys; `returned` is exactly answerIndex (0-based) + explanations; choice 5 → 4 |
| T04 | correct answer: exactly 12 `ready` keys; `returned` is exactly the explanations, with no answer index (not inferred); choice 1 → 0 |
| T05 | old capture absent → legacy_summary; legacy caller unchanged |
| T06 | old question/feedback remains after the current revision changes (`currentFeedbackChanged`) |
| T07 | material change between load and submit → Presentation changed, 0 rows |
| T08 | failed capture (bad answer, no key, foreign attempt, returned `correct` ≠ inserted `is_correct`, inserted `text_id` ≠ this article) → no orphan attempt |
| T09 | selected goal: binding and receipt are the SAME attempt; goal error leaves nothing |
| T10 | repeated read writes 0 rows |
| T11 | A→B foreign == nonexistent; signed_out; invalid; B cannot capture on A's text |
| T12 | raw-table bypass denied for authenticated, anon and service_role |
| T13 | rights withdrawn, unknown or suspended → withheld with no content. A suspended account is withheld before legacy_summary (F4) |
| T14 | immutability |
| T15 | cascade on attempt delete and account delete |
| T16 | withdraw.sql REVOKE-only; legacy path still works |

The mutations m0 (proposal absent, i.e. base), m1 (table revoke removed), m2 (answer inferred from correctness), m3 (rights check removed), m4 (presentation recheck removed), m5 (same-transaction check removed), r3 (full stored answer_key projected), r4 (is_correct binding dropped) and r7 (text_id/article binding dropped) each make the suite fail; the exit files are in `evidence/`.

**Limits.**
- The production `grade_dcp_item`, the getter's reviewed-hash list, Supabase RLS internals and PostgREST are not exercised.
- Single connection: two-connection lock contention is NOT_RUN.
- The "submit/reload uncertainty" item is covered by contract only: no API returns a "latest" receipt (T01), and the read requires an id the client actually received. Proving that the app never guesses belongs to the T-0503 composition tests.
- PC 1280/1440 is not applicable, since this is SQL only.
