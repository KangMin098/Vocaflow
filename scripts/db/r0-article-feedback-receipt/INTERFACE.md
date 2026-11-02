# r0 article-practice feedback receipt — FROZEN capture/read interface (T-0502 · Core 2)

Status: **PROPOSAL interface, frozen for the app writer (T-0503).** Not applied. No migration, grant or app code here.
`proposal.sql` (step 2) implements exactly this; any change to this file is a new frozen version announced to the Lead.

Contract source: `## CORE-LEARNING-FIRST-20261102 v1` → Core 2 (EXECUTION_BACKLOG.md, LF-trim section SHA `fec38211…`).
Schema id of the read projection: `vocaflow.article-practice-receipt/1`.

## RPCs (all `SECURITY DEFINER`, `search_path = public, pg_temp`, owner = `auth.uid()`, EXECUTE → `authenticated` only)

### 1. Capture — unbound (replaces the client call to `submit_article_practice` when a receipt is wanted)

```
submit_article_practice_receipted(
  p_article_id uuid,
  p_text_id    uuid,
  p_item_id    uuid,
  p_choice     int,      -- 1..5, UNCHANGED existing client contract (same as submit_article_practice)
  p_presented  jsonb     -- the exact `payload` object the client received for p_item_id from
                         -- article_practice_items(p_article_id): {passage?, stem_ko?, choices?, choice_language?}
) RETURNS jsonb
```

### 2. Capture — selected goal (only when the learner explicitly selected a stored goal; composes T-0424's proposed wrapper)

```
submit_article_practice_with_goal_receipted(
  p_article_id uuid, p_text_id uuid, p_item_id uuid,
  p_choice int,                -- 1..5
  p_presented jsonb,
  p_goal_id uuid, p_goal_revision int
) RETURNS jsonb
```
Requires T-0424 `submit_article_practice_with_goal` to be applied first (dependency, not created here).

**Capture success JSON** = the unchanged grade JSON of the composed RPC, plus one key:

```jsonc
{
  "correct": true,                       // unchanged
  "attempt_id": "<uuid>",                // unchanged — the EXISTING csat_item_attempts.id
  "answer_key": { ... },                 // unchanged grade_dcp_item rule (correct: explanation fields only, NO answer;
                                         //   wrong: full key incl. "answer" 1..5)
  "goal": { "goalId": "…", "revision": 1 },   // only on the goal variant (unchanged T-0424 shape)
  "receipt": { "attemptId": "<same uuid as attempt_id>" }
}
```

**Capture errors** (raised; the whole call rolls back — no attempt row, no receipt row is left):
- every existing `submit_article_practice` / `grade_dcp_item` / goal-wrapper error, unchanged
  (`Forbidden`, `Bad request`, `Bad choice`, `Item not available`, `Article not available`, `Text not available`,
  `Stale copy`, `Goal not available`, `Goal revision stale`, `Goal not active`, `Grade receipt invalid`, …)
- `Presentation changed` — `p_presented` is not equal (jsonb equality) to the current server presentation of the item,
  re-read **under the submit locks** before grading. Client must reload the question; it must NOT resubmit the old choice.
- `Receipt capture failed` — the graded attempt could not be bound 1:1 (defensive; should not occur).

**Error precedence (F6, documented, order unchanged):** the capture RPCs first run the auth/choice checks and the
locked presentation recheck (`Forbidden` → `Bad request` → `Bad choice` → `Item not available` / `Article not available` →
`Presentation changed`), and only then delegate to the composed submit. So on the goal variant, goal errors
(`Goal not available` / `Goal revision stale` / `Goal not active`) surface only after the presentation matched. Either way the
whole call rolls back; the client handles each error independently and never retries unbound or with another goal.

Retry semantics are the existing append-per-call semantics: no idempotency key, no exactly-once. After a transport-uncertain
result the client must not guess or reuse "the latest attempt"; it may only read a receipt by an `attempt_id` it actually received.

### 3. Read

```
get_article_practice_receipt(p_attempt_id uuid) RETURNS jsonb   -- STABLE, writes nothing
```
Takes ONLY the attempt id; identity is `auth.uid()`. Foreign and nonexistent attempts return the identical `not_found`.

**State enum** (closed, `state` field; same 7 values as the T-0425 model):

| state | returned by | meaning / fields |
|---|---|---|
| `ready` | read RPC | owner + receipt present + current access/rights granted → full projection below |
| `legacy_summary` | read RPC | owner's attempt exists but has NO receipt (old row / unbound legacy caller), account active. `{state, attemptId, correct, respondedAt}` only — no content, no reconstruction |
| `withheld` | read RPC | owner's attempt, but access is denied now: account suspended/deleted (checked first, for every own attempt incl. ones without a receipt — F4), or the receipt's article rights are denied/unknown (not published / not copyright_safe_in_kr / missing). `{state, attemptId}` only |
| `not_found` | read RPC | no such attempt OR not this user's (indistinguishable). `{state}` |
| `signed_out` | read RPC | `auth.uid()` is null. `{state}` |
| `invalid` | read RPC | `p_attempt_id` null, or the stored receipt fails its own integrity check. `{state}` |
| `unavailable` | **client only** | transport / RPC error / unparseable response. Never returned by SQL. |

**`ready` projection** (exact keys; absent fields are omitted, never null-filled or reconstructed):

```jsonc
{
  "schema": "vocaflow.article-practice-receipt/1",
  "state": "ready",
  "attemptId": "<uuid>",
  "capturedAt": "<timestamptz, server now() of the submit transaction>",
  "itemType": "title" | "topic" | "blank" | "content_match",
  "articleId": "<uuid>",
  "presentation": { "passage"?: …, "stem_ko"?: …, "choices"?: […], "choice_language"?: … },   // as shown & graded
  "submittedChoiceIndex": 0..4,          // 0-based
  "correct": true | false,
  "returned": {
    "answerIndex"?: 0..4,                // 0-based; PRESENT ONLY if grade actually returned "answer" (wrong answers)
    "explanation_ko"?: "…",              // each present only if actually returned at grade
    "explanation_writer"?: "…",
    "rationale_ko"?: "…"
  },
  "feedbackRevisionId": "<uuid>",        // opaque, minted per receipt; NOT a hash of the answer domain
  "currentFeedbackChanged": true | false // item's current answer_key/payload differs from the graded one (history is NOT rewritten)
}
```
Explanation fields are independent of `answerIndex`: a correct answer normally has explanations and no `answerIndex`.

## Choice conversion — exactly one place

- Client → server stays **1..5** (`p_choice`, unchanged contract; `grade_dcp_item` grades the 1-based value).
- The capture RPC converts **once**, server-side, when writing the receipt: `submitted_choice_index = p_choice - 1`,
  `returned answer index = (answer_key->>'answer')::int - 1` (only if `answer` was returned).
- Everything read back is **0-based**. The app adds 1 only for display labels (①..⑤). The app never converts in the other direction.

## Storage summary (detail and effects declared in proposal.sql)

Private table `article_practice_receipt`, PK = FK `attempt_id → csat_item_attempts(id) ON DELETE CASCADE`
(owner account deletion and owner attempt deletion remove the receipt). RLS on with no policies, and no table privileges for
anon/authenticated/service_role, so the receipt is reachable only through the read RPC (no raw-table bypass).
**Update-immutable, not undeletable (F3):** a trigger rejects every UPDATE (any role); deletion still happens through the
declared cascade only — the owner deleting their own attempt (`cia_owner`) or account deletion removes the receipt with it.
Exactly one receipt per attempt. Capture is one transaction with the graded attempt.
