// scripts/qa/r0-article-goal-receipt-preflight/lib/pins.mjs
// T-0506 CORE3-OFFLINE-PREFLIGHT-20261102 v1 — source pins (file-only). No network/Auth/DB.
// The app pin is intentionally EMPTY: T-0503 is not frozen, so app verification must report BLOCKED_SOURCE.
import { createHash } from 'node:crypto'
import fs from 'node:fs'

export const CONTRACT = 'CORE3-OFFLINE-PREFLIGHT-20261102 v1'

export const INTERFACE_PIN = Object.freeze({
  path: 'D:/workspace/vocaflow-core2-receipt-sql/scripts/db/r0-article-feedback-receipt/INTERFACE.md',
  sha256: '247fdc0e14dabfd52d442d492840edf50b3d30ae83a77c0f2312778e8927130d',
  sqlCommit: 'f62b80378fe027291f88d21b74946ccd85fb7d2c',
})
export const PROPOSAL_PIN = Object.freeze({
  path: 'D:/workspace/vocaflow-core2-receipt-sql/scripts/db/r0-article-feedback-receipt/proposal.sql',
  sha256: '3a920edafb6684bc1aea6c3e47d5e287146cc67ad1626df10bc5f30cea7762b2',
})
// T-0503 app: no frozen commit/hash yet. Fill ONLY from an actual T-0503 freeze report.
export const APP_PIN = Object.freeze({ frozen: false, commit: null, files: {} })

// Pure helpers reused from the old live-QA preparation, ONLY after this exact byte check (sha256, CORE3 contract).
export const GUARDS_PIN = Object.freeze({
  path: 'D:/workspace/vocaflow-core-app/.vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/guards.mjs',
  sha256: '56be04761bdfc0105954eed0f9bd77e251853d95280a7467f9afe76fe1bbc6b5',
  reused: ['sha256', 'canonical', 'scrubString', 'containsSecretLike'],
})

export const RPC = Object.freeze({
  submitUnbound: 'submit_article_practice_receipted',
  submitGoal: 'submit_article_practice_with_goal_receipted',
  read: 'get_article_practice_receipt',
})
export const SCHEMA = 'vocaflow.article-practice-receipt/1'
export const READY_KEYS = Object.freeze(['articleId', 'attemptId', 'capturedAt', 'correct', 'currentFeedbackChanged', 'feedbackRevisionId',
  'itemType', 'presentation', 'returned', 'schema', 'state', 'submittedChoiceIndex'])

const sha = (b) => createHash('sha256').update(b).digest('hex')

/** Load the pinned guards module only if its bytes match; returns the four pure helpers. */
export async function loadGuards(path = GUARDS_PIN.path, expected = GUARDS_PIN.sha256) {
  let bytes
  try { bytes = fs.readFileSync(path) } catch { return { ok: false, problem: 'guards_missing' } }
  if (sha(bytes) !== expected) return { ok: false, problem: 'guards_hash_mismatch' }
  const m = await import(new URL(`file:///${path.replace(/^\/+/, '')}`).href)
  const out = Object.fromEntries(GUARDS_PIN.reused.map((k) => [k, m[k]]))
  if (GUARDS_PIN.reused.some((k) => typeof out[k] !== 'function')) return { ok: false, problem: 'guards_export_missing' }
  return { ok: true, ...out }
}
