// scripts/play-world-b/blend/verify-window.mjs
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { intake } from './intake.mjs'
import { compareWindow } from './measure.mjs'

// Reject missing, stale or mismatched release evidence before reading optional local traces.
// This command never adds a lesson or emits a release file.
export function verifyWindow(report, course, readGame, readBaseline) {
  const rows = report.accepted.filter((r) => r.course === course)
  if (rows.length !== 1)
    return {
      status: 'unmeasured',
      reasons: report.rows.find((r) => r.id === course)?.reasons ?? ['unknown-course'],
    }
  if (!readGame || !readBaseline) return { status: 'unmeasured', reasons: ['missing-traces'] }
  const result = compareWindow(rows[0], readGame(), readBaseline())
  return { ...result, course, revision: rows[0].revision, activity: rows[0].activity, app: report.pins.app }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [course, game, baseline] = process.argv.slice(2)
  const report = await intake()
  const read = (path) => (path ? () => JSON.parse(readFileSync(path, 'utf8')) : undefined)
  const days = course ? [course] : ['i3-l11-u4-day-3', 'i3-l11-u6-day-4']
  for (const day of days) {
    const result = verifyWindow(report, day, read(game), read(baseline))
    console.log(day, result)
    if (result.status !== 'pass') process.exitCode = result.status === 'short' ? 1 : 2
  }
}
