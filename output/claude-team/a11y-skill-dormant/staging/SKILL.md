---
name: accessibility
description: "Vocaflow web accessibility procedure; dormant local implementation pending separate activation approval."
disable-model-invocation: true
user-invocable: false
metadata:
  origin: ECC
  scope: vocaflow-web
  status: dormant
---

# Accessibility — Vocaflow web (DORMANT)

> **Dormant.** This is a local file only. Do not apply it to real development TASKs until a separate activation approval exists. This note is not a security boundary; the frontmatter fields above are the engine-level control.

Adapted from ECC `skills/accessibility` (MIT, see `LICENSE` and `SOURCE.md`). Web only (Next.js app in `apps/web`). Project canon wins over this file: `AGENTS.md`, `DESIGN.md`, `docs/CONVENTIONS.md`, `apps/web/CLAUDE.md` — read the parts that cover the screen you are changing.

## 1. Project rules that are stricter than WCAG

- **Targets: 44px.** Interactive controls are at least 44×44 CSS px (project absolute rule). WCAG 2.5.8's 24px minimum is **not** a substitute. Inline-text exceptions only where an existing component canon already defines them — do not widen exceptions.
- **Visible focus** on every interactive element (project "always" rule). Do not remove an outline without a visible replacement (ring / outline with real contrast).
- **No color-only information** — pair color with text, icon or shape (memory-decay colors included).
- **Labels:** placeholder is never the only label.
- **Korean text:** `break-keep` on Korean; keep Korean learning text, English learning text and UI guidance distinguishable (`lang` where the language changes).
- **Motion:** use existing motion tokens; `prefers-reduced-motion` reduces (removes movement / rotation / scale, keeps fades), it does not switch everything off.

## 2. Criteria to check (WCAG 2.2, by number)

- **Perceivable:** text contrast 4.5:1 (normal) / 3:1 (large text and UI component boundaries, 1.4.3 / 1.4.11); text alternatives for meaningful images and icon-only controls (1.1.1); `aria-hidden` on decorative icons; reflow at 320 CSS px equivalent / 400% zoom on PC without loss of function (1.4.10).
- **Operable:** everything reachable and operable by keyboard with no trap (2.1.1 / 2.1.2); logical focus order (2.4.3);
  - **2.4.7 Focus Visible (AA)** — a focus indicator is visible;
  - **2.4.11 Focus Not Obscured (Minimum) (AA)** — the focused element is not fully hidden by sticky headers, overlays or session frames;
  - **2.4.13 Focus Appearance (AAA)** — indicator size/contrast; treat as a target, not a claimed level.
  Single-pointer alternative for drag (2.5.7). Global key shortcuts follow the screen's documented key/modifier contract (a documented Ctrl/Alt shortcut is valid; an undocumented modifier combination must not trigger the plain-key action), ignore IME composition, and leave keys to focused native controls.
- **Understandable:** errors described in text with a correction hint (3.3.1 / 3.3.3); consistent navigation; no redundant re-entry (3.3.7).
- **Robust:** native elements first (`button`, `a`, `input`, `select`, `dialog`); correct name / role / state (`aria-expanded`, `aria-pressed`, `aria-busy`, `aria-disabled`, 4.1.2); status changes in a live region (`role="status"` / `role="alert"`, 4.1.3). Prefer `aria-disabled` over `disabled` when focus must stay on the control during a pending action — `aria-disabled` does **not** block events, so the real action guard and duplicate-submit guard must still be enforced in code.
- **Project invariant:** labels, hidden text and live regions must not reveal answers or review evidence early, and accessibility changes must not change grading, learning records, FSRS or auth.
- **Dialogs / menus:** focus moves in on open, is contained while open, `Escape` or a close button exits, and focus returns to the trigger on close.

## 3. How to verify — keep three levels separate

1. **Automated** — reuse the existing Playwright paths and `@axe-core/playwright` usage already in `apps/web/tests/e2e/` (e.g. `14-learner-quality.spec.ts`). Add assertions there or in a focused mounted test; do not create a new runner. Automated checks find only a subset of issues.
2. **Manual keyboard / visual (PC 1280 / 1440)** — real Tab / Shift+Tab / Enter / Space / Escape in a browser with the app CSS: focus visible and not obscured, 44px measured, no horizontal overflow, focus return after dialogs and failures.
3. **Real screen reader** — only when actually run (NVDA / VoiceOver). Otherwise record it as NOT_RUN.

Report each level with its own result. A pass on one or two levels is **not** "WCAG conformant" and is not evidence of a learning effect. Real Auth / DB-write checks need their own existing approval scope.

## 4. Anti-patterns

- `div` / `span` with `onClick` and no role or keyboard handling.
- `outline-none` with no visible replacement.
- Status or error shown only by color.
- Dialogs that let focus escape to the background, or close without returning focus.
- Alt text like "image of …" (the role is already announced).
