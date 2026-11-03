# T-0522 — isolated loader / call verification results

Run `20261103011140-94d737` (receipt `receipt-20261103011140-94d737.json`). Precheck-only dry run `20261103011133-f29448` created a clone but ran no session. Both TEMP clone roots are preserved. Claude Code 2.1.316, binary sha256 `e896a9d8…2d52`. 3 one-shot sessions, no retries.

## Production (read only)

main `fc274af6a`, before and after identical:

| file | sha256 |
|---|---|
| SKILL.md | fa765a4891523803f9bb9ec8f313248dfd0f593af270516fe57a7e42f70206e6 |
| LICENSE | 326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2 |
| SOURCE.md | 93d4ed75ac65c6c546f89bec8019992a28181aefe0bd9aec6ca0f38673b3dd73 |

## Isolation precheck — PASS

- Clone tree is exactly `exact-dormant/.claude/skills/accessibility/{3 files}`, `manual-only/…/{3 files}` and `mcp-empty.json`. There is no CLAUDE.md, settings, hooks, rules, .mcp.json, .env or transcripts.
- exact-dormant equals production byte for byte. manual-only differs in one line only (line 5 `user-invocable: false` → `true`), and its LICENSE and SOURCE.md are equal.
- The only `.claude` ancestor is the home user-config folder (needed for the existing login), and it has no accessibility skill.
- Every session's init showed `tools = [Skill]` only, 0 MCP servers, permission mode `dontAsk` and 0 permission denials. No stop condition fired.

## Per case

| case | discovery | call / dispatch | body load | block |
|---|---|---|---|---|
| D-AUTO (exact-dormant, plain question) | OBSERVED not listed (hidden skills are omitted; not a loader failure) | OBSERVED 0 Skill tool_use | OBSERVED absent (no body marker in the stream) | UNKNOWN (no explicit runtime block event); observed auto-calls 0 for this session only |
| D-MANUAL (exact-dormant, `/accessibility …`) | OBSERVED not listed | OBSERVED not dispatched to the model: result `success` with **0 turns and 0 tokens** | OBSERVED absent | the explicit call did not reach the model; exact mechanism UNKNOWN (no block event) |
| M-MANUAL (manual-only, `/accessibility …`) | **OBSERVED listed** (skills 19 → 20, slash commands 55 → 56) | **UNKNOWN**: no command tag or Skill tool_use in the stream. Indirect only: +2,321 cache-creation tokens versus D-AUTO with the same ask, which is consistent with body injection but is not dispatch metadata | not observable in the stream (marker absent) | n/a |

Times (UTC): D-AUTO 01:11:41–01:11:48, D-MANUAL 01:11:48–01:11:50, M-MANUAL 01:11:50–01:11:56.

## Procedure smoke — INCONCLUSIVE

D-AUTO and M-MANUAL both returned the gold codes, `min_px` 44 and correct WCAG levels (2.4.7 AA, 2.4.11 AA, 2.4.13 AAA). D-AUTO had no skill, so this does **not** discriminate. The closed code vocabulary named `TARGET_SIZE_BELOW_44`, which hinted the 44px answer to the model, and that is a fixture design flaw. No rerun was made because of the 3-session cap. A future run should use a neutral code (for example `TARGET_SIZE_TOO_SMALL`) and ask for the threshold.

## Privacy

- `privacy.test.mjs`: 3/3 pass. Canaries in message, content, error, nested fields, tool input, result text, unknown events, path, raw session id and an API-key-shaped string do not appear in the projection.
- The stored receipt has only closed metadata. Session ids are stored as opaque `sess_<hash>`. The clone path is recorded as a category plus folder name. No stream, prompt or response text is saved, and stderr is stored as a class (all `none`).

## Limits

- `--max-turns` is not in the 2.1.316 help, so it was not used. The host timeout was 120 s.
- `--max-budget-usd 1` covers API spend only.
- `--no-session-persistence` covers CLI session files; provider-side operational metadata is out of scope.
- 19 skills and 55 slash commands were listed even with `--setting-sources project` (built-in or plugin sources). Their names were not stored.
- Production stays DORMANT. No activation, TASK use or A/B. T-0518, T-0519 and T-0520 files were not touched. No perf-store write was made; the receipt is a compatible sanitized input only.

---

# v1.1 — Root review corrections (T-0522-independent-20261103)

R1 artifacts above and `receipt-20261103011140-94d737.json` are preserved unchanged. Their corrected reading is in `r1-corrected-interpretation.json`: missing marker or tool_use means **UNKNOWN**, not observed absence (F01).

## Code changes (new files; R1 runner/projector kept for history)

- `projector-v1_1.mjs`: positive invocation/load proof only from a Skill `tool_use` for `accessibility` whose **id** matches a `tool_result`. A title echoed by the assistant, or a title in the prompt, an error or the result text, is not proof. Absence gives `UNKNOWN`. `stopCheck()` decides stop reasons per event: unsafe tools, MCP present, non-Skill tool use, permission denial, unexpected load in a dormant clone.
- `runner-v1_1.mjs`: kills the child **while streaming** as soon as a stop reason appears, stores only the closed reason code, and starts no further case (F03). Neutral output vocabulary; no 24/44 anywhere in the prompt outside the fixture (F02).
- `v1_1.test.mjs` plus `privacy.test.mjs`: **11/11 pass** (`v1_1-tests.log`, exit 0). Coverage:
  - hidden direct dispatch → UNKNOWN; missing marker → UNKNOWN; assistant/prompt/error title echo → not load;
  - id-correlated ok / blocked / mismatched id;
  - prompt has no threshold hint; per-event stop reasons;
  - a fake child that emits an unsafe init and would run for 3 s is killed in under 2.5 s, its later output is never read, and only `unsafe_tools` is stored;
  - v1.1 privacy canaries, including the raw tool_use id.

## The one new case — M-SKILLTOOL (manual-only clone, run `20261103012927-c9151d`)

Precheck PASS:
- clone tree exact; only `user-invocable` flipped; `disable-model-invocation: true` kept; LICENSE and SOURCE.md equal;
- prompt has no threshold digits; CLI 2.1.316, binary sha256 `e896a9d8…2d52`.

Prompt: ordinary text, then `/accessibility`, then a request to invoke the Skill tool before auditing the synthetic snippet.

| item | result |
|---|---|
| time (UTC) | 01:29:28 – 01:29:36, exit 0, no stop condition, 3 turns |
| tools / MCP / permission | `[Skill]` only / 0 / `dontAsk`, 0 denials |
| discovery | OBSERVED_LISTED |
| invocation | **INVOKED_OBSERVED** — 1 Skill tool_use for `accessibility`, matching tool_result ok (error 0) |
| body content | tool_result ok, but the body title marker was **not** seen in the tool_result. The result proves a successful Skill call; the body text itself is not exposed in the stream (content load = UNKNOWN) |
| block | n/a (manual-only clone; the model-side Skill call succeeded on an explicit user request with `disable-model-invocation: true` kept) |
| procedure | gold codes matched, `min_target_px` 44 with no hint in the input, WCAG 2.4.7 AA / 2.4.11 AA / 2.4.13 AAA correct, verify levels AUTOMATED + MANUAL_KEYBOARD_VISUAL |

Interpretation limits: 44px also appears in general knowledge (WCAG 2.5.5 AAA, platform guidelines), so this is a finite observation consistent with the Skill. It is not proof that the Skill supplied the procedure, and not an effect claim. No browser, axe or screen reader was run.

Production `fc274af6a` and the three files are unchanged before and after this run (same hashes as above). The clone root is preserved. No R1 session was rerun.

## v1.1 contract (86a71c08) conformance note

- The single permitted new case is `M-SKILLTOOL` above (run `20261103012927-c9151d`, committed in `a956b9b9`). It is **not** rerun. Total sessions: 3 (R1) + 1 (v1.1).
- Item 2(d) regression extended: fake children that stream a permission denial, or an id-correlated successful accessibility call inside a dormant clone, are killed mid-stream (under 2.5 s, end marker never written). Local regressions now pass **13/13** (`v1_1-tests.log`, exit 0).
- The input schema uses neutral codes and a `min_target_px` number with no example value. 44 and 24 do not appear in the input, code names, examples or schema; the gold answer exists only in the runner (`GOLD`) and is never sent.
- Perf linkage: no perf-store write and no T-0518/T-0519 file change. The receipt is a sanitized metadata input. For T-0519-style attribution it gives an explicit run id, an opaque session hash and start/end times. Linking is not done (T-0518 is not integrated and T-0519 auto-attribution is design-only).
