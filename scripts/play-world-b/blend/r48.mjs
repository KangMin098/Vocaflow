// scripts/play-world-b/blend/r48.mjs
import { snapshot, media, inspect, manifest } from './audit.mjs'
import { r48Pins as pins } from './intake.mjs'
import { isDeepStrictEqual as same } from 'node:util'
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
// Read the static graphics ledger independently of sound-mill release decisions.
const repo = snapshot('../Vocaflow-play-papercut', pins.art)
const { cells } = repo.data('art-src/game/quality-r48/cells.json')
const latest = 'apps/web/src/lib/play-content/reviewed-phonics-pictures-r48.generated.json'
const { courses, quizzes } = manifest()
const tasks = new Map(courses.flatMap((c) => c.activities.map((a) => [a.id, a])))
for (const q of quizzes) tasks.set(q.id, q)
const list = []
for (const c of cells) {
  const { word, original, table, display, scenes } = c
  if (!display?.sha256 && table) {
    list.push({ word, status: 'missing-hash' })
    continue
  }
  const bindings = table ? repo.data(table).filter((b) => b.word === word) : []
  const b = bindings[0]
  if (
    table &&
    (bindings.length !== 1 ||
      !same(b.original, original) ||
      display.path !== media(b.picture.src) ||
      !/^[a-f0-9]{64}$/.test(display.sha256))
  ) {
    list.push({ word, status: 'bad-binding' })
    continue
  }
  const cell = table ? await inspect(repo.read(display.path), b.picture, display.sha256) : {}
  const mismatches = []
  for (const [id, path] of scenes) {
    const value = path
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .slice(1)
      .reduce((v, k) => v?.[k], tasks.get(id))
    if (
      !value ||
      value.word !== word ||
      (table && !b.meanings.includes(value.ko)) ||
      !same(value.picture, original)
    )
      mismatches.push({ id, path })
  }
  list.push({
    word,
    table,
    display,
    cellHash: cell.cellHash,
    scenes: scenes.length,
    mismatches,
    status: !table ? 'hold' : cell.ink ? 'match' : (cell.error ?? 'blank'),
  })
}
const report = {
  graphics: pins.art,
  count: list.length,
  quizzes: quizzes.length,
  matched: list.filter((r) => r.status === 'match').length,
  r48: list.filter((r) => r.table === latest && r.status === 'match').length,
  held: list.filter((r) => r.status === 'hold').map((r) => r.word),
  invalid: list.filter((r) => !['hold', 'match'].includes(r.status)).map((r) => r.word),
  scenes: list.reduce((sum, r) => sum + (r.scenes ?? 0), 0),
  mismatch: list.filter((r) => r.mismatches?.length).map((r) => [r.word, r.mismatches.length]),
}
console.log(report)
const dir = fileURLToPath(new URL('../../../output/play-world-b/blend/', import.meta.url))
mkdirSync(dir, { recursive: true })
writeFileSync(dir + '/r48.json', JSON.stringify({ report, list }, null, 2) + '\n')
if (report.invalid.length || report.mismatch.length || report.r48 !== repo.data(latest).length) process.exitCode = 1
