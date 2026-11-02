# T-0480 arcade key guard — evidence

Helper `apps/web/src/lib/game/keyboard-guard.ts` `isGameKeyIgnorable(e)` ignores Ctrl/Meta/Alt combos, IME composition (isComposing / keyCode 229), and auto-repeat (except Arrow keys). Shift is allowed. The helper is an early return in the 5 global keydown handlers. Per-handler findings before the edit:

- GhostRace: no guard at all. 1/2 choose the line, 1-5 answer.
- LexiconEstate: no guard. 1-n hold a card, 1-4 appraise it.
- MorphemeRules: had an IME guard only. No modifier/repeat guard, so Ctrl+Enter cast.
- SilentRule: no guard. 0-9 toggle, Enter submits the judgement.
- WordfallCadence: already had the Ctrl/Meta/Alt guard. It lacked IME/repeat, so a held digit could answer. It now uses the helper, which adds IME and repeat handling. That part is partial new coverage.

Evidence:
- `unit-pass.log` / `.exit` — helper unit tests.
- `harness/` — esbuild + Chromium mount of the real components. `node harness/build.mjs [--baseline]`, then `node harness/run.mjs dist|dist-base`. `baseline-src/` is the HEAD (e4c65896b) source with relative imports made absolute.
- `mounted-base.log` / `.exit` — counterexamples fail on base: 10/15 FAIL (all 10 counterexamples), and the 5 plain-key controls pass.
- `mounted-pass.log` / `.exit` / `mounted-dist.json` — 15/15 with the fix.
- `tsc.exit`, `eslint.exit`.

Mounted: SilentRule, GhostRace, LexiconEstate at 1280x900, without app CSS. Not mounted:
- MorphemeRules: there is no simple deterministic answer state without a staged corridor.
- WordfallCadence: play waits on speech synthesis ("첫 발음이 곧 나옵니다"), which does not progress in headless Chromium.
Both are covered by the shared helper unit tests and the source diff only.
NOT_RUN: 1440 viewport, app-CSS visual/focus/44px pass (this is a keyboard-logic change with no layout change), and the vitest related suites.
