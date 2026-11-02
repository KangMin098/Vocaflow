// scripts/qa/r0-article-goal-receipt-preflight/lib/preflight.mjs
// File-only source preflight: interface / SQL proposal / app pins. Inputs are bytes the caller read from local files.
// Any missing, unfrozen or mismatched pin → BLOCKED_SOURCE (never a pass). Nothing here touches network/Auth/DB.
import { createHash } from 'node:crypto'

import { APP_PIN, INTERFACE_PIN, PROPOSAL_PIN, RPC, SCHEMA } from './pins.mjs'

const sha = (b) => createHash('sha256').update(b).digest('hex')

/**
 * @param {{ interfaceBytes?: Buffer|null, proposalBytes?: Buffer|null, app?: { frozen: boolean, commit: string|null, files: Record<string,string> }, appActual?: { commit: string|null, files: Record<string,string|null> } }} input
 * @returns {{ status: 'SOURCES_PINNED' | 'BLOCKED_SOURCE', problems: string[], parts: Record<string,string> }}
 */
export function checkSources({ interfaceBytes = null, proposalBytes = null, app = APP_PIN, appActual = null } = {}) {
  const problems = []
  const parts = {}

  if (!interfaceBytes) { problems.push('interface_missing'); parts.interface = 'BLOCKED_SOURCE' }
  else if (sha(interfaceBytes) !== INTERFACE_PIN.sha256) { problems.push('interface_hash_mismatch'); parts.interface = 'BLOCKED_SOURCE' }
  else {
    const t = interfaceBytes.toString('utf8')
    const missing = [RPC.submitUnbound, RPC.submitGoal, RPC.read, SCHEMA].filter((s) => !t.includes(s))
    if (missing.length) { problems.push(...missing.map((m) => `interface_lacks:${m}`)); parts.interface = 'BLOCKED_SOURCE' } else parts.interface = 'PINNED'
  }

  if (!proposalBytes) { problems.push('proposal_missing'); parts.proposal = 'BLOCKED_SOURCE' }
  else if (sha(proposalBytes) !== PROPOSAL_PIN.sha256) { problems.push('proposal_hash_mismatch'); parts.proposal = 'BLOCKED_SOURCE' }
  else {
    const t = proposalBytes.toString('utf8')
    const missing = [RPC.submitUnbound, RPC.submitGoal, RPC.read].filter((s) => !t.includes(`create function public.${s}(`))
    if (missing.length) { problems.push(...missing.map((m) => `proposal_lacks:${m}`)); parts.proposal = 'BLOCKED_SOURCE' } else parts.proposal = 'PINNED'
  }

  // App (T-0503): only a frozen pin with every file hash matching counts. No guessing a current commit.
  if (!app?.frozen || !app.commit || !Object.keys(app.files ?? {}).length) { problems.push('app_not_frozen'); parts.app = 'BLOCKED_SOURCE' }
  else if (!appActual || appActual.commit !== app.commit) { problems.push('app_commit_mismatch'); parts.app = 'BLOCKED_SOURCE' }
  else {
    const bad = Object.entries(app.files).filter(([p, h]) => appActual.files?.[p] !== h).map(([p]) => `app_file:${p}`)
    const lacks = typeof appActual.text === 'string' ? [RPC.submitUnbound, RPC.submitGoal, RPC.read, SCHEMA].filter((s) => !appActual.text.includes(s)) : []
    if (bad.length || lacks.length) { problems.push(...bad, ...lacks.map((m) => `app_lacks:${m}`)); parts.app = 'BLOCKED_SOURCE' } else parts.app = 'PINNED'
  }

  return { status: problems.length ? 'BLOCKED_SOURCE' : 'SOURCES_PINNED', problems, parts }
}
