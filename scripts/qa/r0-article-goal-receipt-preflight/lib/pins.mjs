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
// T-0503 app: frozen at 5082d627 (Lead report 2026-11-02). Hashes are of `git show <commit>:<path>` bytes (non-test sources).
export const APP_PIN = Object.freeze({
  frozen: true,
  repo: 'D:/workspace/vocaflow-core-app',
  commit: '5082d627bfc75557ee31398d5c9cd61d5d34ff43',
  files: Object.freeze({
    'apps/web/src/app/(main)/practice/article/[articleId]/page.tsx': 'e093389f4901fb0a31f3fe9a09735b23277ba7a32fae7d271863a29b465f418f',
    'apps/web/src/app/(main)/practice/receipt/[attemptId]/ReceiptViewerGate.tsx': '6c53384bbc916f1b414e77341de87a6ea6d1562568508a562f099c456de35573',
    'apps/web/src/app/(main)/practice/receipt/[attemptId]/page.tsx': '82a379c262c5fe7c12c430f1a232e66bba80e5e3f2da1a2638cc9973d63aa785',
    'apps/web/src/components/practice/ArticlePracticeBridge.tsx': 'f3af015059108d6ea1ba9526e1f8e1a6ba68923552ebf40c31a0e475403b78dd',
    'apps/web/src/lib/learner/article-feedback-receipt/parse.ts': 'a9c015f34e3dc5c731c38fb716697dc2a9d6d83546372c2bb9729dd9d1ec65e8',
    'apps/web/src/lib/learner/article-feedback-receipt/repository.server.ts': '55121a3a72cefa8af277e61ef20d67f66de36ef1becab3d40b4d5685d17d8d0d',
    'apps/web/src/lib/learner/article-feedback-receipt/types.ts': '8626caf235c6f3882b195f08b790787f703fb0b93a71656b6f3bf72bbd6fd718',
    'apps/web/src/lib/learner/article-practice-actions.ts': '1b6095728000c44cdd4913fe8a58140f694637eca88b1a238ef27156cc3ad0c4',
    'apps/web/src/lib/learner/article-practice-contract.ts': '6f3ec85a16d630981e6d61f7c09e8612656cad94e02b79161855fb183adf2e4f',
  }),
})

/** Actual app state read with local `git show` only (no network): { commit, files: {path: sha|null}, text } */
export function readAppActual(pin = APP_PIN, show) {
  const files = {}
  let text = ''
  for (const p of Object.keys(pin.files)) {
    let b = null
    try { b = show(pin.repo, pin.commit, p) } catch { b = null }
    files[p] = b ? sha(b) : null
    if (b) text += b.toString('utf8')
  }
  return { commit: Object.values(files).some((x) => x) ? pin.commit : null, files, text }
}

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
