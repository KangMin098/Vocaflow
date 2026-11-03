# Source and status — accessibility skill (Vocaflow local, dormant)

## Upstream

- Repository: `affaan-m/everything-claude-code`
- Pin (full commit): `b38be6a7f6350964d59328b52f0624e1d1d552d1`
- SKILL.md: https://raw.githubusercontent.com/affaan-m/everything-claude-code/b38be6a7f6350964d59328b52f0624e1d1d552d1/skills/accessibility/SKILL.md
  - 6,546 bytes, sha256 `2762f21d09d199009ed4f95b28c911436b367c30963dc5ddb48b8e1ad7fc1585`
- LICENSE: https://raw.githubusercontent.com/affaan-m/everything-claude-code/b38be6a7f6350964d59328b52f0624e1d1d552d1/LICENSE
  - 1,071 bytes, sha256 `326146379f01bb137c0a5d3c54770c1aa31076705c8b88a7f6b26a460f6221b2`, MIT, Copyright (c) 2026 Affaan Mustafa
- Both files were re-fetched from these fixed URLs on 2026-11-03 and matched byte count and sha256 before anything was placed. This pin was approved by the user for this local implementation on 2026-11-03; it is not assumed to be the same as any earlier ECC audit pin.

## Adaptation

- Adapter: Claude (Claude Code, team-pilot-b), task T-0521, contract ACCESSIBILITY-WEB-LOCAL-DORMANT-20261103 v1.
- `LICENSE` is the upstream file, byte for byte.
- `SKILL.md` is rewritten, not copied:
  - web only — iOS / Android examples, traits, the platform mapping table, the mermaid diagram and related-skill references removed;
  - project canon added: 44px targets (the WCAG 24px minimum is not used as a substitute), visible focus, no color-only information, Korean `break-keep` and language distinction, reduced-motion as "reduce, not off";
  - focus criteria numbered correctly: 2.4.7 Focus Visible (AA), 2.4.11 Focus Not Obscured Minimum (AA), 2.4.13 Focus Appearance (AAA) — upstream cited 2.4.11 for visible focus;
  - verification split into automated (existing Playwright / axe), manual keyboard / visual, and real screen reader; partial passes are not called WCAG conformance;
  - dormant frontmatter: `disable-model-invocation: true`, `user-invocable: false`; no `allowed-tools`, `context: fork`, `agent`, scripts or dynamic commands.
- The adapted files' own sha256 values are kept in the separate submission manifest (`output/claude-team/a11y-skill-dormant/manifest.json`), not here.

## Status

- Approved: writing these three local files only.
- **Not approved:** activation, invocation (`/accessibility` or the Skill tool), use in development TASKs, A/B experiments, any ECC-wide install.
- Runtime effect of the frontmatter in a live session: UNKNOWN / NOT_RUN until there is a read-only catalog or loader observation.

## Repository tracking exception

`.gitignore` ignores `.claude/skills/*` (DD-07: third-party skills stay untracked). These three files are tracked as a **deliberate DD-07 exception approved by the user for these 3 files only**, added by exact path with `git add -f`; `.gitignore` itself is unchanged.

## Rollback (non-destructive)

Scope is exactly these three files and their folder:

- `.claude/skills/accessibility/SKILL.md`
- `.claude/skills/accessibility/LICENSE`
- `.claude/skills/accessibility/SOURCE.md`

Steps:
1. Check that the three files still have the sha256 values recorded in the manifest. If any differs, stop and report — do not remove someone else's edit.
2. Move the folder out of discovery to a quarantine path that does not exist yet (for example `output/claude-team/a11y-skill-dormant/quarantine/<date>/`), then check that `.claude/skills/accessibility/` no longer exists.
3. Restore, if needed, by moving the same folder back after checking that the destination does not exist.

Nothing else (settings, hooks, other skills) is touched by either direction.
