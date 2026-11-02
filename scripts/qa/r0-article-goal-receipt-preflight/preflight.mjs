#!/usr/bin/env node
// scripts/qa/r0-article-goal-receipt-preflight/preflight.mjs — file-only CLI (T-0506).
//   node scripts/qa/r0-article-goal-receipt-preflight/preflight.mjs [--events <synthetic-events.json>]
// Reads ONLY local files: the pinned INTERFACE.md / proposal.sql and an optional synthetic event file. No network/Auth/DB, no execute mode.
// Exit: 0 = sources pinned AND (no events given or synthetic journey ok) · 2 = BLOCKED_SOURCE · 1 = synthetic journey not ok / bad input.
// Output is scrubbed with the pinned guards helpers (ids/tokens/emails/cookies masked). Not live QA.
import fs from 'node:fs'

import { verifyJourney } from './lib/collector.mjs'
import { checkSources } from './lib/preflight.mjs'
import { CONTRACT, INTERFACE_PIN, PROPOSAL_PIN, loadGuards } from './lib/pins.mjs'

const read = (p) => { try { return fs.readFileSync(p) } catch { return null } }
const args = process.argv.slice(2)
const evIdx = args.indexOf('--events')
const guards = await loadGuards()
if (!guards.ok) { console.log(JSON.stringify({ contract: CONTRACT, status: 'BLOCKED_SOURCE', problems: [guards.problem] })); process.exit(2) }

const sources = checkSources({ interfaceBytes: read(INTERFACE_PIN.path), proposalBytes: read(PROPOSAL_PIN.path) })
let journey = null
if (evIdx >= 0) {
  const raw = read(args[evIdx + 1])
  let events = null
  try { events = raw ? JSON.parse(raw.toString('utf8')) : null } catch { events = null }
  journey = events ? verifyJourney(events) : { verdict: 'FAIL', problems: ['events_unreadable'], notLiveQa: true }
}
const out = { contract: CONTRACT, sources, journey, notLiveQa: true }
const text = guards.scrubString(JSON.stringify(out))
console.log(text)
process.exit(sources.status === 'BLOCKED_SOURCE' ? 2 : journey && journey.verdict !== 'SYNTHETIC_JOURNEY_OK' ? 1 : 0)
