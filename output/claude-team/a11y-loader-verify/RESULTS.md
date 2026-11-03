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
